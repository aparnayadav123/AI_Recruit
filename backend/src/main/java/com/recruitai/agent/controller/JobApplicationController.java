package com.recruitai.agent.controller;

import com.recruitai.agent.entity.JobApplication;
import com.recruitai.agent.service.JobApplicationService;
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
@RequestMapping("/api/applications")

public class JobApplicationController {

    @Autowired
    private JobApplicationService applicationService;

    private static final java.util.Set<String> ALLOWED_SORT_FIELDS = java.util.Set.of(
            "id", "candidateId", "jobId", "status", "stage", "matchScore",
            "source", "appliedDate", "stageDate", "createdAt", "updatedAt");

    @GetMapping
    public ResponseEntity<Page<JobApplication>> getAllApplications(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "appliedDate") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir,
            @RequestParam(required = false) String candidateId,
            @RequestParam(required = false) String jobId) {

        String field = (sortBy == null || sortBy.isBlank()) ? "appliedDate" : sortBy.trim();
        if (!ALLOWED_SORT_FIELDS.contains(field)) {
            throw new IllegalArgumentException("Invalid sort field: " + field);
        }
        String dirStr = (sortDir == null || sortDir.isBlank()) ? "desc" : sortDir.trim();
        if (!"asc".equalsIgnoreCase(dirStr) && !"desc".equalsIgnoreCase(dirStr)) {
            throw new IllegalArgumentException("Invalid sort direction: " + dirStr + ". Allowed values: asc, desc.");
        }

        Sort.Direction direction = dirStr.equalsIgnoreCase("desc") ? Sort.Direction.DESC : Sort.Direction.ASC;
        Pageable pageable = PageRequest.of(page, size, Sort.by(direction, field));

        Page<JobApplication> applications = applicationService.getApplicationsFiltered(candidateId, jobId, pageable);
        return ResponseEntity.ok(applications);
    }

    @PostMapping
    public ResponseEntity<JobApplication> createApplication(@Valid @RequestBody JobApplication application) {
        JobApplication createdApplication = applicationService.createApplication(application);
        return ResponseEntity.status(201).body(createdApplication);
    }

    @GetMapping("/{id}")
    public ResponseEntity<JobApplication> getApplicationById(@PathVariable String id) {
        JobApplication application = applicationService.getApplicationById(id)
                .orElseThrow(() -> new com.recruitai.agent.exception.ResourceNotFoundException("Application", id));
        return ResponseEntity.ok(application);
    }

    @PutMapping("/{id}")
    public ResponseEntity<JobApplication> updateApplication(
            @PathVariable String id,
            @Valid @RequestBody JobApplication application) {
        JobApplication updatedApplication = applicationService.updateApplication(id, application);
        return ResponseEntity.ok(updatedApplication);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteApplication(@PathVariable String id) {
        applicationService.deleteApplication(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/candidate/{candidateId}")
    public ResponseEntity<List<JobApplication>> getApplicationsByCandidate(@PathVariable String candidateId) {
        List<JobApplication> applications = applicationService.getApplicationsByCandidate(candidateId);
        return ResponseEntity.ok(applications);
    }

    @GetMapping("/job/{jobId}")
    public ResponseEntity<List<JobApplication>> getApplicationsByJob(@PathVariable String jobId) {
        List<JobApplication> applications = applicationService.getApplicationsByJob(jobId);
        return ResponseEntity.ok(applications);
    }

    @GetMapping("/status/{status}")
    public ResponseEntity<Page<JobApplication>> getApplicationsByStatus(
            @PathVariable String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {

        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "appliedDate"));
        Page<JobApplication> applications = applicationService.getApplicationsByStatus(status, pageable);
        return ResponseEntity.ok(applications);
    }

    // ---------------- Rejection management (Phase 2) ----------------

    @GetMapping("/rejected")
    public ResponseEntity<List<JobApplication>> getRejectedApplications() {
        return ResponseEntity.ok(
                applicationService.getApplicationsByStatus(JobApplication.ApplicationStatus.REJECTED));
    }

    @GetMapping("/tracker")
    public ResponseEntity<List<java.util.Map<String, Object>>> getTrackerApplications() {
        return ResponseEntity.ok(applicationService.getTrackerApplications());
    }

    @GetMapping("/rejection-reasons")
    public ResponseEntity<List<String>> getRejectionReasons() {
        return ResponseEntity.ok(java.util.List.of(
                "Experience Less", "Skill Mismatch", "Technical Round Failed", "Manager Round Failed",
                "Communication Issue", "Salary Expectation High", "Position Closed",
                "Candidate Not Interested", "Other"));
    }

    // ---------------- Structured interview pipeline (Phase 1, additive) ----------------

    @PostMapping("/{id}/stages/init")
    public ResponseEntity<JobApplication> initStages(@PathVariable String id) {
        return ResponseEntity.ok(applicationService.initStages(id));
    }

    @PostMapping("/{id}/stages/record")
    public ResponseEntity<JobApplication> recordStage(
            @PathVariable String id,
            @RequestBody java.util.Map<String, Object> body) {
        if (body == null) {
            throw new IllegalArgumentException("Request body is required.");
        }
        String stageName = body.get("stage") == null ? null : String.valueOf(body.get("stage"));
        String outcome = body.get("outcome") == null ? null : String.valueOf(body.get("outcome"));
        String interviewer = body.get("interviewer") == null ? null : String.valueOf(body.get("interviewer"));
        Integer rating = null;
        if (body.get("rating") != null && !String.valueOf(body.get("rating")).isBlank()) {
            Object rawRating = body.get("rating");
            if (rawRating instanceof Number) {
                rating = ((Number) rawRating).intValue();
            } else {
                try {
                    rating = Integer.parseInt(String.valueOf(rawRating).trim());
                } catch (NumberFormatException ex) {
                    throw new IllegalArgumentException("Rating must be a number between 1 and 5.");
                }
            }
        }
        String feedback = body.get("feedback") == null ? null : String.valueOf(body.get("feedback"));
        String notes = body.get("notes") == null ? null : String.valueOf(body.get("notes"));
        return ResponseEntity.ok(
                applicationService.recordStage(id, stageName, outcome, interviewer, rating, feedback, notes));
    }

    @GetMapping("/statistics")
    public ResponseEntity<?> getApplicationStatistics() {
        return ResponseEntity.ok(applicationService.getApplicationStatistics());
    }

    @GetMapping("/trends")
    public ResponseEntity<java.util.Map<String, Long>> getApplicationTrends(
            @RequestParam(defaultValue = "7") int days) {
        return ResponseEntity.ok(applicationService.getDailyApplicationCounts(days));
    }
}
