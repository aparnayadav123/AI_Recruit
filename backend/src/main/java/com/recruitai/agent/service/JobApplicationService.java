package com.recruitai.agent.service;

import com.recruitai.agent.entity.Candidate;
import com.recruitai.agent.entity.Job;
import com.recruitai.agent.entity.JobApplication;
import com.recruitai.agent.entity.JobApplication.ApplicationStatus;
import com.recruitai.agent.entity.InterviewStage;
import com.recruitai.agent.exception.DuplicateResourceException;
import com.recruitai.agent.exception.ResourceNotFoundException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import com.recruitai.agent.repository.JobApplicationRepository;
import com.recruitai.agent.repository.CandidateRepository;
import com.recruitai.agent.repository.JobRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

import java.util.Optional;

@Service
@Transactional
public class JobApplicationService {

    @Autowired
    private JobApplicationRepository applicationRepository;

    @Autowired
    private CandidateRepository candidateRepository;

    @Autowired
    private JobRepository jobRepository;

    @Autowired(required = false)
    private com.recruitai.agent.repository.CandidateAuditEventRepository auditRepository;

    @Autowired(required = false)
    private CandidateLifecycleService lifecycleService;

    @Autowired
    private MongoTemplate mongoTemplate;

    private static boolean isMissingId(String val) {
        if (val == null || val.isBlank()) return true;
        String trimmed = val.trim();
        return "null".equalsIgnoreCase(trimmed) || "undefined".equalsIgnoreCase(trimmed);
    }

    public JobApplication createApplication(JobApplication application) {
        if (isMissingId(application.getCandidateId())) {
            throw new IllegalArgumentException("candidateId is required.");
        }
        if (isMissingId(application.getJobId())) {
            throw new IllegalArgumentException("jobId is required.");
        }

        // Validate candidate exists
        if (!candidateRepository.existsById(application.getCandidateId())) {
            throw new ResourceNotFoundException("Candidate", application.getCandidateId());
        }

        // Validate job exists and is open for applications
        Optional<Job> jobOpt = jobRepository.findById(application.getJobId());
        if (jobOpt != null) {
            Job job = jobOpt.orElseThrow(() -> new ResourceNotFoundException("Job", application.getJobId()));
            String jobStatus = job.getStatus() == null ? "" : job.getStatus().trim();
            if ("Closed".equalsIgnoreCase(jobStatus) || "Cancelled".equalsIgnoreCase(jobStatus)
                    || "Filled".equalsIgnoreCase(jobStatus) || "Inactive".equalsIgnoreCase(jobStatus)) {
                throw new IllegalArgumentException("Cannot apply to a closed job.");
            }
            if (isBlank(application.getJobTitle()) && !isBlank(job.getTitle())) {
                application.setJobTitle(job.getTitle());
            }
        } else if (!jobRepository.existsById(application.getJobId())) {
            throw new ResourceNotFoundException("Job", application.getJobId());
        }

        // Check if candidate has already applied for this job
        Optional<JobApplication> existingApplication = applicationRepository
                .findByCandidateIdAndJobId(application.getCandidateId(), application.getJobId());

        if (existingApplication.isPresent()) {
            throw new DuplicateResourceException("Candidate has already applied for this job");
        }

        if (application.getStatus() == null) {
            application.setStatus(ApplicationStatus.PENDING);
        }
        if (application.getStage() == null || application.getStage().isBlank()) {
            application.setStage("Applied");
        }
        if (application.getStageDate() == null) {
            application.setStageDate(LocalDateTime.now());
        }
        if (application.getAppliedDate() == null) {
            application.setAppliedDate(LocalDateTime.now());
        }

        return applicationRepository.save(application);
    }

    public Optional<JobApplication> getApplicationById(String id) {
        return applicationRepository.findById(id);
    }

    public List<JobApplication> getApplicationsByCandidate(String candidateId) {
        return applicationRepository.findByCandidateId(candidateId);
    }

    public List<JobApplication> getApplicationsByJob(String jobId) {
        return applicationRepository.findByJobId(jobId);
    }

    public Optional<JobApplication> getApplicationByCandidateAndJob(String candidateId, String jobId) {
        return applicationRepository.findByCandidateIdAndJobId(candidateId, jobId);
    }

    public List<JobApplication> getApplicationsByStatus(ApplicationStatus status) {
        List<JobApplication> list = applicationRepository.findByStatus(status);
        if (status == ApplicationStatus.REJECTED && !list.isEmpty()) {
            // Batch-load referenced candidates & jobs in 2 queries (eliminates N+1 DB roundtrips and writes on GET).
            Set<String> candIds = new HashSet<>();
            Set<String> jobIds = new HashSet<>();
            for (JobApplication app : list) {
                boolean needsCand = isBlank(app.getCandidateName()) || isBlank(app.getRejectionReason())
                        || isBlank(app.getRejectedBy()) || app.getRejectedDate() == null;
                if (needsCand && !isBlank(app.getCandidateId())) {
                    candIds.add(app.getCandidateId());
                }
                if (isBlank(app.getJobTitle()) && !isBlank(app.getJobId())) {
                    jobIds.add(app.getJobId());
                }
            }

            Map<String, Candidate> candMap = new HashMap<>();
            if (!candIds.isEmpty()) {
                candidateRepository.findAllById(candIds).forEach(c -> candMap.put(c.getId(), c));
            }
            Map<String, Job> jobMap = new HashMap<>();
            if (!jobIds.isEmpty()) {
                jobRepository.findAllById(jobIds).forEach(j -> jobMap.put(j.getId(), j));
            }

            for (JobApplication app : list) {
                Candidate c = app.getCandidateId() != null ? candMap.get(app.getCandidateId()) : null;
                if (isBlank(app.getCandidateName()) && c != null) {
                    app.setCandidateName(c.getName());
                }
                if (isBlank(app.getJobTitle())) {
                    Job j = app.getJobId() != null ? jobMap.get(app.getJobId()) : null;
                    if (j != null && !isBlank(j.getTitle())) {
                        app.setJobTitle(j.getTitle());
                    } else if (c != null && !isBlank(c.getRole())) {
                        app.setJobTitle(c.getRole());
                    }
                }
                if (isBlank(app.getRejectionReason())) {
                    app.setRejectionReason(c != null && !isBlank(c.getRejectionReason())
                            ? c.getRejectionReason()
                            : "Profile does not meet criteria");
                }
                if (isBlank(app.getRejectedBy())) {
                    app.setRejectedBy(c != null && !isBlank(c.getRejectedBy())
                            ? c.getRejectedBy()
                            : "Hiring Team");
                }
                if (app.getRejectedDate() == null) {
                    if (c != null && c.getRejectedDate() != null) {
                        app.setRejectedDate(c.getRejectedDate());
                    } else if (c != null && c.getUpdatedAt() != null) {
                        app.setRejectedDate(c.getUpdatedAt());
                    } else if (app.getUpdatedAt() != null) {
                        app.setRejectedDate(app.getUpdatedAt());
                    } else {
                        app.setRejectedDate(app.getAppliedDate());
                    }
                }
            }
        }
        return list;
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    /**
     * Lightweight projection for the Application Tracker table — selects only the
     * fields rendered/exported by the tracker and omits null keys to cut payload size.
     */
    public List<Map<String, Object>> getTrackerApplications() {
        Query query = new Query(Criteria.where("deleted").ne(true));
        query.with(Sort.by(Sort.Direction.DESC, "appliedDate"));
        query.fields()
                .include("candidateId")
                .include("candidateName")
                .include("jobId")
                .include("jobTitle")
                .include("status")
                .include("stage")
                .include("matchScore")
                .include("source")
                .include("appliedDate")
                .include("rejectionReason")
                .include("rejectedBy")
                .include("rejectedDate")
                .include("hiredDate");
        List<JobApplication> apps = mongoTemplate.find(query, JobApplication.class);
        List<Map<String, Object>> out = new ArrayList<>(apps.size());
        for (JobApplication a : apps) {
            Map<String, Object> row = new HashMap<>(16);
            row.put("id", a.getId());
            if (a.getCandidateId() != null) row.put("candidateId", a.getCandidateId());
            if (a.getCandidateName() != null) row.put("candidateName", a.getCandidateName());
            if (a.getJobId() != null) row.put("jobId", a.getJobId());
            if (a.getJobTitle() != null) row.put("jobTitle", a.getJobTitle());
            if (a.getStatus() != null) row.put("status", a.getStatus().name());
            if (a.getStage() != null) row.put("stage", a.getStage());
            if (a.getMatchScore() != null) row.put("matchScore", a.getMatchScore());
            if (a.getSource() != null) row.put("source", a.getSource());
            if (a.getAppliedDate() != null) row.put("appliedDate", a.getAppliedDate().toString());
            if (a.getRejectionReason() != null) row.put("rejectionReason", a.getRejectionReason());
            if (a.getRejectedBy() != null) row.put("rejectedBy", a.getRejectedBy());
            if (a.getRejectedDate() != null) row.put("rejectedDate", a.getRejectedDate().toString());
            if (a.getHiredDate() != null) row.put("hiredDate", a.getHiredDate().toString());
            out.add(row);
        }
        return out;
    }

    public Page<JobApplication> getApplicationsByStatus(ApplicationStatus status, Pageable pageable) {
        return applicationRepository.findByStatus(status, pageable);
    }

    public Page<JobApplication> getAllApplications(Pageable pageable) {
        return applicationRepository.findAll(pageable);
    }

    public Page<JobApplication> getApplicationsFiltered(String candidateId, String jobId, Pageable pageable) {
        boolean hasCand = !isBlank(candidateId);
        boolean hasJob = !isBlank(jobId);
        if (!hasCand && !hasJob) {
            return applicationRepository.findAll(pageable);
        }
        List<JobApplication> list;
        if (hasCand && hasJob) {
            list = applicationRepository.findByCandidateIdAndJobId(candidateId.trim(), jobId.trim())
                    .map(java.util.List::of)
                    .orElseGet(java.util.Collections::emptyList);
        } else if (hasCand) {
            list = applicationRepository.findByCandidateId(candidateId.trim());
        } else {
            list = applicationRepository.findByJobId(jobId.trim());
        }
        int start = (int) Math.min(pageable.getOffset(), list.size());
        int end = Math.min(start + pageable.getPageSize(), list.size());
        return new org.springframework.data.domain.PageImpl<>(list.subList(start, end), pageable, list.size());
    }

    public List<JobApplication> getCandidateApplicationsByStatus(String candidateId, ApplicationStatus status) {
        return applicationRepository.findByCandidateIdAndStatus(candidateId, status);
    }

    public List<JobApplication> getJobApplicationsByStatus(String jobId, ApplicationStatus status) {
        return applicationRepository.findByJobIdAndStatus(jobId, status);
    }

    public JobApplication updateApplication(String id, JobApplication applicationDetails) {
        return applicationRepository.findById(id)
                .map(application -> {
                    application.setStatus(applicationDetails.getStatus());
                    application.setResumeUrl(applicationDetails.getResumeUrl());
                    application.setCoverLetter(applicationDetails.getCoverLetter());
                    application.setNotes(applicationDetails.getNotes());
                    application.setStage(applicationDetails.getStage());
                    application.setStageDate(applicationDetails.getStageDate());
                    application.setRemarks(applicationDetails.getRemarks());
                    return applicationRepository.save(application);
                })
                .orElseThrow(() -> new ResourceNotFoundException("Application", id));
    }

    public JobApplication updateApplicationStatus(String id, ApplicationStatus status) {
        return applicationRepository.findById(id)
                .map(application -> {
                    application.setStatus(status);
                    return applicationRepository.save(application);
                })
                .orElseThrow(() -> new ResourceNotFoundException("Application", id));
    }

    public void deleteApplication(String id) {
        if (!applicationRepository.existsById(id)) {
            throw new ResourceNotFoundException("Application", id);
        }
        applicationRepository.deleteById(id);
    }

    public long getTotalApplicationsCount() {
        return applicationRepository.count();
    }

    public long getApplicationsCountByJob(String jobId) {
        return applicationRepository.countByJobId(jobId);
    }

    public long getApplicationsCountByJobAndStatus(String jobId, ApplicationStatus status) {
        return applicationRepository.countByJobIdAndStatus(jobId, status);
    }

    public long getApplicationsCountByCandidate(String candidateId) {
        return applicationRepository.countByCandidateId(candidateId);
    }

    public List<JobApplication> getRecentApplications(int days) {
        LocalDateTime date = LocalDateTime.now().minusDays(days);
        return applicationRepository.findApplicationsAfter(date);
    }

    public List<JobApplication> getApplicationsBetweenDates(LocalDateTime startDate, LocalDateTime endDate) {
        return applicationRepository.findApplicationsBetweenDates(startDate, endDate);
    }

    public List<Object[]> getApplicationStatistics() {
        return applicationRepository.countApplicationsByStatus();
    }

    public Page<JobApplication> getApplicationsByStatus(String status, Pageable pageable) {
        if (status == null || status.isBlank()) {
            throw new IllegalArgumentException("Status is required.");
        }
        try {
            ApplicationStatus applicationStatus = ApplicationStatus.valueOf(status.trim().toUpperCase());
            return applicationRepository.findByStatus(applicationStatus, pageable);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException(
                    "Invalid application status '" + status.trim()
                            + "'. Allowed values: PENDING, SCREENING, UNDER_REVIEW, SHORTLISTED, INTERVIEW, OFFER, REJECTED, HIRED, WITHDRAWN, NOT_ELIGIBLE.");
        }
    }

    // ---------------- Structured interview pipeline (Phase 1, additive) ----------------

    /** Seed the 5 canonical stages on an application if it has none yet. Idempotent. */
    public JobApplication initStages(String id) {
        JobApplication app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Application", id));
        if (app.getStages() == null || app.getStages().isEmpty()) {
            List<InterviewStage> stages = new ArrayList<>();
            for (String name : InterviewStage.CANONICAL) {
                stages.add(new InterviewStage(name));
            }
            app.setStages(stages);
            app.setUpdatedAt(LocalDateTime.now());
            applicationRepository.save(app);
        }
        return app;
    }

    private static final java.util.Set<String> VALID_STAGE_OUTCOMES =
            java.util.Set.of("PENDING", "PASS", "FAIL", "HOLD");

    /**
     * Record the outcome of one interview stage (Pass/Fail/Hold + interviewer/rating/feedback).
     * Derives the application status from the stage outcomes. Only mutates the JobApplication —
     * the Candidate document is intentionally left untouched.
     */
    public JobApplication recordStage(String id, String stageName, String outcome, String interviewer,
                                      Integer rating, String feedback, String notes) {
        if (stageName == null || stageName.isBlank()) {
            throw new IllegalArgumentException("stage is required.");
        }
        if (outcome == null || outcome.isBlank()) {
            throw new IllegalArgumentException("outcome is required. Allowed values: PENDING, PASS, FAIL, HOLD.");
        }
        String normalizedOutcome = outcome.trim().toUpperCase();
        if (!VALID_STAGE_OUTCOMES.contains(normalizedOutcome)) {
            throw new IllegalArgumentException(
                    "Invalid stage outcome '" + outcome.trim() + "'. Allowed values: PENDING, PASS, FAIL, HOLD.");
        }
        if (rating != null && (rating < 1 || rating > 5)) {
            throw new IllegalArgumentException("Rating must be between 1 and 5.");
        }

        JobApplication app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Application", id));
        if (app.getStages() == null) {
            app.setStages(new ArrayList<>());
        }
        InterviewStage stage = app.getStages().stream()
                .filter(s -> s.getName() != null && s.getName().equalsIgnoreCase(stageName.trim()))
                .findFirst()
                .orElse(null);
        if (stage == null) {
            stage = new InterviewStage(stageName.trim());
            app.getStages().add(stage);
        }
        stage.setOutcome(normalizedOutcome);
        if (interviewer != null) {
            stage.setInterviewer(interviewer);
        }
        if (rating != null) {
            stage.setRating(rating);
        }
        if (feedback != null) {
            stage.setFeedback(feedback);
        }
        if (notes != null) {
            stage.setNotes(notes);
        }
        stage.setDate(LocalDateTime.now());

        deriveStatusFromStages(app);
        app.setStage(stageName.trim());
        app.setStageDate(LocalDateTime.now());
        app.setUpdatedAt(LocalDateTime.now());
        return applicationRepository.save(app);
    }

    /** Any FAIL -> REJECTED; HR Round PASS -> HIRED; any HOLD -> SHORTLISTED; else UNDER_REVIEW. */
    private void deriveStatusFromStages(JobApplication app) {
        if (app.getStages() == null || app.getStages().isEmpty()) {
            return;
        }
        boolean anyFail = false;
        boolean anyHold = false;
        boolean hrPassed = false;
        for (InterviewStage s : app.getStages()) {
            String o = s.getOutcome() == null ? "" : s.getOutcome().trim().toUpperCase();
            if ("FAIL".equals(o)) {
                anyFail = true;
            }
            if ("HOLD".equals(o)) {
                anyHold = true;
            }
            if ("HR Round".equalsIgnoreCase(s.getName()) && "PASS".equals(o)) {
                hrPassed = true;
            }
        }
        if (anyFail) {
            app.setStatus(ApplicationStatus.REJECTED);
            if (app.getRejectedDate() == null) {
                app.setRejectedDate(LocalDateTime.now());
            }
        } else if (hrPassed) {
            app.setStatus(ApplicationStatus.HIRED);
            if (app.getHiredDate() == null) {
                app.setHiredDate(LocalDateTime.now());
            }
        } else if (anyHold) {
            app.setStatus(ApplicationStatus.SHORTLISTED);
        } else {
            app.setStatus(ApplicationStatus.UNDER_REVIEW);
        }
    }

    public java.util.Map<String, Long> getDailyApplicationCounts(int days) {
        LocalDateTime startDate = LocalDateTime.now().minusDays(days);
        List<JobApplication> applications = applicationRepository.findApplicationsAfter(startDate);

        java.util.Map<String, Long> counts = new java.util.LinkedHashMap<>();

        // Initialize map with all dates
        for (int i = days - 1; i >= 0; i--) {
            String date = LocalDateTime.now().minusDays(i).toLocalDate().toString();
            counts.put(date, 0L);
        }

        // Fill with actual counts
        for (JobApplication app : applications) {
            if (app.getAppliedDate() != null) {
                String date = app.getAppliedDate().toLocalDate().toString();
                counts.put(date, counts.getOrDefault(date, 0L) + 1);
            }
        }
        return counts;
    }
}
