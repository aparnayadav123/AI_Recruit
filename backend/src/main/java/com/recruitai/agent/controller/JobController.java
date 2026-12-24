package com.recruitai.agent.controller;

import com.recruitai.agent.entity.Job;
import com.recruitai.agent.service.JobService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import java.util.List;

@RestController
@RequestMapping("/api/jobs")

public class JobController {

    @Autowired
    private JobService jobService;

    @Autowired
    private com.recruitai.agent.service.RediscoveryService rediscoveryService;

    private static final java.util.Set<String> ALLOWED_SORT_FIELDS = java.util.Set.of(
            "id", "title", "company", "location", "department", "employmentType",
            "salary", "experienceLevel", "hiringManager", "industry", "remote",
            "deadline", "status", "publishedToCareers", "postedDate", "applicants",
            "createdAt", "updatedAt");

    @GetMapping
    public ResponseEntity<Page<Job>> getAllJobs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {

        String field = (sortBy == null || sortBy.isBlank()) ? "createdAt" : sortBy.trim();
        if (!ALLOWED_SORT_FIELDS.contains(field)) {
            throw new IllegalArgumentException("Invalid sort field: " + field);
        }
        String dirStr = (sortDir == null || sortDir.isBlank()) ? "desc" : sortDir.trim();
        if (!"asc".equalsIgnoreCase(dirStr) && !"desc".equalsIgnoreCase(dirStr)) {
            throw new IllegalArgumentException("Invalid sort direction: " + dirStr + ". Allowed values: asc, desc.");
        }

        Sort.Direction direction = dirStr.equalsIgnoreCase("desc") ? Sort.Direction.DESC : Sort.Direction.ASC;
        Pageable pageable = PageRequest.of(page, size, Sort.by(direction, field));

        Page<Job> jobs = jobService.getAllJobs(pageable);
        return ResponseEntity.ok(jobs);
    }

    @PostMapping
    public ResponseEntity<Job> createJob(@Valid @RequestBody Job job) {
        Job createdJob = jobService.createJob(job);
        return ResponseEntity.status(201).body(createdJob);
    }

    @PostMapping("/reset")
    public ResponseEntity<String> resetJobs() {
        jobService.resetAndSeedJobs();
        return ResponseEntity.ok("Jobs Reset and Seeded Successfully");
    }

    @GetMapping("/{id}")
    public ResponseEntity<Job> getJobById(@PathVariable String id) {
        Job job = jobService.getJobById(id);
        return ResponseEntity.ok(job);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Job> updateJob(@PathVariable String id, @Valid @RequestBody Job job) {
        Job updatedJob = jobService.updateJob(id, job);
        return ResponseEntity.ok(updatedJob);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteJob(@PathVariable String id) {
        jobService.deleteJob(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/search")
    public ResponseEntity<Page<Job>> searchJobs(
            @RequestParam String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {

        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Job> jobs = jobService.searchJobs(search, pageable);
        return ResponseEntity.ok(jobs);
    }

    @GetMapping("/status/{status}")
    public ResponseEntity<Page<Job>> getJobsByStatus(
            @PathVariable String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {

        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Job> jobs = jobService.getJobsByStatus(status, pageable);
        return ResponseEntity.ok(jobs);
    }

    @GetMapping("/department/{department}")
    public ResponseEntity<List<Job>> getJobsByDepartment(@PathVariable String department) {
        List<Job> jobs = jobService.getJobsByDepartment(department);
        return ResponseEntity.ok(jobs);
    }

    @GetMapping("/statistics")
    public ResponseEntity<?> getJobStatistics() {
        return ResponseEntity.ok(jobService.getJobStatistics());
    }

    @GetMapping("/distribution")
    public ResponseEntity<java.util.Map<String, Long>> getJobDistribution() {
        return ResponseEntity.ok(jobService.getJobsByDepartmentDistribution());
    }

    @GetMapping("/public")
    public ResponseEntity<List<Job>> getPublicJobs() {
        // Only return Open jobs that have been explicitly approved for the live careers page
        List<Job> publishedJobs = jobService.getPublishedOpenJobs();
        return ResponseEntity.ok(publishedJobs);
    }

    @PostMapping("/{id}/publish-to-careers")
    public ResponseEntity<Job> publishToCareers(@PathVariable String id) {
        Job published = jobService.publishJob(id);
        return ResponseEntity.ok(published);
    }

    @PostMapping("/{id}/unpublish-from-careers")
    public ResponseEntity<Job> unpublishFromCareers(@PathVariable String id) {
        Job unpublished = jobService.unpublishJob(id);
        return ResponseEntity.ok(unpublished);
    }

    // ---------------- Rediscovery (Module 8/9) ----------------
    @GetMapping("/{id}/suggested-candidates")
    public ResponseEntity<?> getSuggestedCandidates(@PathVariable String id) {
        return ResponseEntity.ok(rediscoveryService.getSuggestedForJob(id));
    }

    // ---------------- Lifecycle (Phase 2) ----------------
    @PostMapping("/{id}/close")
    public ResponseEntity<Job> closeJob(@PathVariable String id) {
        return ResponseEntity.ok(jobService.closeJob(id));
    }

    @PostMapping("/{id}/reopen")
    public ResponseEntity<Job> reopenJob(@PathVariable String id) {
        return ResponseEntity.ok(jobService.reopenJob(id));
    }

    @PostMapping("/{id}/archive")
    public ResponseEntity<Job> archiveJob(@PathVariable String id) {
        return ResponseEntity.ok(jobService.archiveJob(id));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<Job> cancelJob(@PathVariable String id) {
        return ResponseEntity.ok(jobService.cancelJob(id));
    }
}
