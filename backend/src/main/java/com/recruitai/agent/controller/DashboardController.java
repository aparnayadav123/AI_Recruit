package com.recruitai.agent.controller;

import com.recruitai.agent.entity.Candidate;
import com.recruitai.agent.service.CandidateService;
import com.recruitai.agent.service.InterviewService;
import com.recruitai.agent.service.JobService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    @Autowired
    private CandidateService candidateService;

    @Autowired
    private InterviewService interviewService;

    @Autowired
    private JobService jobService;

    /**
     * Single-shot dashboard summary endpoint that aggregates all dashboard metrics
     * in parallel using lightweight MongoDB aggregations and field projections.
     */
    @GetMapping("/summary")
    public ResponseEntity<Map<String, Object>> getDashboardSummary() {
        CompletableFuture<Map<String, Long>> candStatsFut =
                CompletableFuture.supplyAsync(() -> candidateService.getCandidateStatistics());

        CompletableFuture<Map<String, Long>> interviewStatsFut =
                CompletableFuture.supplyAsync(() -> {
                    try {
                        return interviewService.getInterviewStatistics();
                    } catch (Exception e) {
                        return Collections.emptyMap();
                    }
                });

        CompletableFuture<Map<String, Map<String, Long>>> trendsFut =
                CompletableFuture.supplyAsync(() -> candidateService.getDailyCandidateCountsBySource(14));

        CompletableFuture<List<Map<String, Object>>> jobsFut =
                CompletableFuture.supplyAsync(() -> jobService.getJobSummaries());

        CompletableFuture<List<Candidate>> recentFut =
                CompletableFuture.supplyAsync(() -> candidateService
                        .getAllCandidates(PageRequest.of(0, 5, Sort.by(Sort.Direction.DESC, "createdAt")))
                        .getContent());

        CompletableFuture<Map<String, Long>> roundCountsFut =
                CompletableFuture.supplyAsync(() -> candidateService.getInterviewRoundCounts());

        CompletableFuture.allOf(candStatsFut, interviewStatsFut, trendsFut, jobsFut, recentFut, roundCountsFut).join();

        Map<String, Object> summary = new HashMap<>();
        summary.put("candidateStats", candStatsFut.join());
        summary.put("interviewStats", interviewStatsFut.join());
        summary.put("trendsBySource", trendsFut.join());
        summary.put("jobs", jobsFut.join());
        summary.put("recentCandidates", recentFut.join());
        summary.put("rawRoundCounts", roundCountsFut.join());
        return ResponseEntity.ok(summary);
    }
}
