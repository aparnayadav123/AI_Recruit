package com.recruitai.agent.service;

import com.recruitai.agent.entity.InterviewStage;
import com.recruitai.agent.entity.Job;
import com.recruitai.agent.entity.JobApplication;
import com.recruitai.agent.entity.JobApplication.ApplicationStatus;
import com.recruitai.agent.repository.JobRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

/**
 * Reports & Analytics — recruitment funnel metrics computed from the (additive) application
 * records. Read-only; does not affect any existing data or behavior.
 */
@Service
public class RecruitmentAnalyticsService {

    @Autowired
    private JobRepository jobRepository;
    @Autowired
    private MongoTemplate mongoTemplate;

    public Map<String, Object> getOverview() {
        Map<String, Object> out = new LinkedHashMap<>();

        CompletableFuture<Long> jobCountFut = CompletableFuture.supplyAsync(() -> jobRepository.count());

        CompletableFuture<List<JobApplication>> appsFut = CompletableFuture.supplyAsync(() -> {
            Query appQuery = new Query(Criteria.where("deleted").ne(true));
            appQuery.fields()
                    .include("status")
                    .include("deleted")
                    .include("stages.name")
                    .include("stages.outcome")
                    .include("stages.date")
                    .include("appliedDate")
                    .include("hiredDate")
                    .include("source")
                    .include("jobId")
                    .include("rejectionReason");
            return mongoTemplate.find(appQuery, JobApplication.class);
        });

        CompletableFuture<Map<String, String>> jobDeptFut = CompletableFuture.supplyAsync(() -> {
            Query jobQuery = new Query();
            jobQuery.fields().include("department");
            Map<String, String> jobDept = new HashMap<>();
            mongoTemplate.find(jobQuery, Job.class).forEach(j -> jobDept.put(j.getId(),
                    j.getDepartment() == null || j.getDepartment().isBlank() ? "General" : j.getDepartment()));
            return jobDept;
        });

        CompletableFuture.allOf(jobCountFut, appsFut, jobDeptFut).join();

        List<JobApplication> apps = appsFut.join();
        Map<String, String> jobDept = jobDeptFut.join();
        long total = apps.size();

        long interviewed = apps.stream().filter(this::reachedInterview).count();
        long hired = apps.stream().filter(a -> a.getStatus() == ApplicationStatus.HIRED).count();
        long rejected = apps.stream().filter(a -> a.getStatus() == ApplicationStatus.REJECTED).count();

        out.put("totalJobs", jobCountFut.join());
        out.put("totalApplications", total);
        out.put("interviewConversionRate", pct(interviewed, total));
        out.put("hiringConversionRate", pct(hired, total));
        out.put("rejectionRate", pct(rejected, total));
        out.put("interviewed", interviewed);
        out.put("hired", hired);
        out.put("rejected", rejected);
        out.put("avgTimeToHireDays", avgTimeToHireDays(apps));
        out.put("sourceAnalysis", sourceAnalysis(apps));
        out.put("departmentHiring", departmentHiring(apps, jobDept));
        out.put("rejectionReasons", rejectionReasons(apps));
        return out;
    }

    private boolean reachedInterview(JobApplication a) {
        // A candidate has "reached interview" once they are AT or PAST the interview stage —
        // either the application status says so (INTERVIEW / OFFER / HIRED), or a real
        // interview round (past Screening) was actually conducted. Pre-interview states
        // (PENDING, SCREENING, UNDER_REVIEW, SHORTLISTED) are reached by screening/selection
        // alone and are NOT counted, so the Interview Rate matches the manual
        // interviewed/total calculation (FR-701 / REP-001).
        ApplicationStatus s = a.getStatus();
        if (s == ApplicationStatus.INTERVIEW || s == ApplicationStatus.OFFER || s == ApplicationStatus.HIRED) {
            return true;
        }
        return a.getStages() != null && a.getStages().stream().anyMatch(this::isConductedInterviewRound);
    }

    /** True for a real interview round (not "Screening") that was actually conducted. */
    private boolean isConductedInterviewRound(InterviewStage st) {
        if (st == null || st.getName() == null || "Screening".equalsIgnoreCase(st.getName().trim())) {
            return false;
        }
        boolean recordedOutcome = st.getOutcome() != null && !"PENDING".equalsIgnoreCase(st.getOutcome().trim());
        return recordedOutcome || st.getDate() != null;
    }

    private double pct(long part, long whole) {
        if (whole <= 0) {
            return 0.0;
        }
        return Math.round((part * 1000.0) / whole) / 10.0;
    }

    private double avgTimeToHireDays(List<JobApplication> apps) {
        long count = 0;
        long totalDays = 0;
        for (JobApplication a : apps) {
            if (a.getStatus() == ApplicationStatus.HIRED && a.getAppliedDate() != null && a.getHiredDate() != null) {
                long days = Duration.between(a.getAppliedDate(), a.getHiredDate()).toDays();
                if (days >= 0) {
                    totalDays += days;
                    count++;
                }
            }
        }
        return count == 0 ? 0.0 : Math.round((totalDays * 10.0) / count) / 10.0;
    }

    private Map<String, Long> sourceAnalysis(List<JobApplication> apps) {
        Map<String, Long> m = new LinkedHashMap<>();
        for (JobApplication a : apps) {
            String src = (a.getSource() == null || a.getSource().isBlank()) ? "Unknown" : a.getSource();
            m.merge(src, 1L, Long::sum);
        }
        return m;
    }

    private Map<String, Long> departmentHiring(List<JobApplication> apps, Map<String, String> jobDept) {
        Map<String, Long> m = new LinkedHashMap<>();
        for (JobApplication a : apps) {
            if (a.getStatus() == ApplicationStatus.HIRED) {
                String dept = jobDept.getOrDefault(a.getJobId(), "General");
                m.merge(dept, 1L, Long::sum);
            }
        }
        return m;
    }

    private Map<String, Long> rejectionReasons(List<JobApplication> apps) {
        Map<String, Long> m = new LinkedHashMap<>();
        for (JobApplication a : apps) {
            if (a.getStatus() == ApplicationStatus.REJECTED) {
                String reason = (a.getRejectionReason() == null || a.getRejectionReason().isBlank())
                        ? "Not recorded" : a.getRejectionReason();
                m.merge(reason, 1L, Long::sum);
            }
        }
        return m;
    }
}
