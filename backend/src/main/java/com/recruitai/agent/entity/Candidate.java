package com.recruitai.agent.entity;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import java.time.LocalDateTime;
import java.util.List;
import com.fasterxml.jackson.databind.annotation.JsonSerialize;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;

@Document(collection = "candidates")
public class Candidate {
    
    @Field("sequence_id")
    private Long sequenceId;

    @Id
    private String id;

    @NotBlank(message = "Name is required. / Name must not exceed 100 characters")
    @Size(max = 100, message = "Name is required. / Name must not exceed 100 characters")
    @Pattern(regexp = "^[A-Za-z\\s.'-]+$", message = "Name is required. / Name must not exceed 100 characters")
    @Field("name")
    private String name;

    @Email(message = "Email should be valid")
    @NotBlank(message = "Email is required")
    @Field("email")
    private String email;

    @Field("role")
    private String role; // e.g. "Senior Backend Dev"

    @Pattern(regexp = "^$|^[+]?[0-9\\s\\-()]{10,20}$", message = "Enter a valid phone number (10-15 digits).")
    @Field("phone")
    private String phone;

    @Field("skills")
    private List<String> skills;

    @Min(value = 0, message = "Experience must be between 0 and 60.")
    @Max(value = 60, message = "Experience must be between 0 and 60.")
    @Field("experience")
    private Double experience;

    @Field("education")
    private List<String> education;

    @Field("industry")
    private String industry;

    @Field("source")
    private String source; // origin of the candidate record

    @Field("confidence_score")
    private Double confidenceScore;

    @Field("audit_log_id")
    private String auditLogId;

    @Field("fit_score")
    private Integer fitScore;

    @Field("resume_id")
    private String resumeId; // Link to Resume entity

    @Field("job_id")
    private String jobId;

    @Field("shortlisted")
    private boolean shortlisted;

    @Field("avatar")
    private String avatar; // URL to avatar

    @Field("status")
    private String status = "New"; // "New", "Screening", "Interview", "Offer", "Rejected"

    @Field("previous_status")
    private String previousStatus;

    @Field("created_at")
    @JsonSerialize(using = JsonTimestamp.Serializer.class)
    @JsonDeserialize(using = JsonTimestamp.Deserializer.class)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Field("updated_at")
    @JsonSerialize(using = JsonTimestamp.Serializer.class)
    @JsonDeserialize(using = JsonTimestamp.Deserializer.class)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @Field("match_reason")
    private String matchReason;

    @Field("interview_date")
    private String interviewDate;

    @Field("interview_time")
    private String interviewTime;

    @Field("interview_type")
    private String interviewType;

    @Field("interview_notes")
    private String interviewNotes;

    @Field("interview_meeting_link")
    private String interviewMeetingLink;

    @Field("rejection_reason")
    private String rejectionReason;

    @Field("rejected_by")
    private String rejectedBy;

    @Field("rejected_date")
    @JsonSerialize(using = JsonTimestamp.Serializer.class)
    @JsonDeserialize(using = JsonTimestamp.Deserializer.class)
    private LocalDateTime rejectedDate;

    // --- Block (fake / inappropriate candidates — permanently excluded) ---
    @Field("blocked")
    private boolean blocked = false;

    @Field("block_reason")
    private String blockReason;

    @Field("blocked_by")
    private String blockedBy;

    @Field("blocked_date")
    private String blockedDate;

    // --- Interview Pipeline Fields ---
    @Field("interview_round")
    private String interviewRound; // "Technical", "Managerial", "HR"

    @Field("round_status")
    private String roundStatus; // "Scheduled", "Feedback Pending", "Passed", "Rejected"

    @Field("current_organization")
    private String currentOrganization;

    @Min(value = 0, message = "Notice must be between 0 and 365 days.")
    @Max(value = 365, message = "Notice must be between 0 and 365 days.")
    @Field("notice_period")
    private Integer noticePeriod;

    @Field("postal_code")
    private String postalCode;

    @Field("current_employment_status")
    private String currentEmploymentStatus;

    @Field("language_skills")
    private List<String> languageSkills;

    @Field("current_salary")
    private String currentSalary;

    @Field("salary_expectation")
    private String salaryExpectation;

    @Field("relevant_experience")
    private Double relevantExperience;

    @Field("country")
    private String country;

    @Field("available_from")
    private String availableFrom;

    @Field("salary_type")
    private String salaryType;

    @Field("locality")
    private String locality;

    @Field("willing_to_relocate")
    private boolean willingToRelocate;

    @Field("summary")
    private String summary;

    @Field("linkedin_url")
    private String linkedinUrl;

    @Field("hotlist")
    private String hotlist;

    // A candidate can belong to MULTIPLE hotlists at once (FR-204). This is the
    // source of truth going forward; the legacy single `hotlist` above is kept for
    // backward-compatibility with older rows and merged in on read.
    @Field("hotlists")
    private java.util.List<String> hotlists = new java.util.ArrayList<>();

    @Field("assigned_by")
    private String assignedBy;

    @Field("job_assigned_by")
    private String jobAssignedBy;

    @Field("assigned_to")
    private String assignedTo;

    @Field("uploaded_by")
    private String uploadedBy;

    @Field("japanese_language_proficiency")
    private String japaneseLanguageProficiency;

    @Field("visa_type")
    private String visaType;

    @Field("visa_validity")
    private String visaValidity;

    @Field("reason_for_change")
    private String reasonForChange;

    @Field("recently_applied_companies")
    private String recentlyAppliedCompanies;

    public String getVisaType() {
        return visaType;
    }

    public void setVisaType(String visaType) {
        this.visaType = visaType;
    }

    public String getVisaValidity() {
        return visaValidity;
    }

    public void setVisaValidity(String visaValidity) {
        this.visaValidity = visaValidity;
    }

    public String getReasonForChange() {
        return reasonForChange;
    }

    public void setReasonForChange(String reasonForChange) {
        this.reasonForChange = reasonForChange;
    }

    public String getRecentlyAppliedCompanies() {
        return recentlyAppliedCompanies;
    }

    public void setRecentlyAppliedCompanies(String recentlyAppliedCompanies) {
        this.recentlyAppliedCompanies = recentlyAppliedCompanies;
    }

    public String getPreviousStatus() {
        return previousStatus;
    }

    public void setPreviousStatus(String previousStatus) {
        this.previousStatus = previousStatus;
    }

    public String getAssignedTo() {
        return assignedTo;
    }

    public void setAssignedTo(String assignedTo) {
        this.assignedTo = assignedTo;
    }

    public String getUploadedBy() {
        return uploadedBy;
    }

    public void setUploadedBy(String uploadedBy) {
        this.uploadedBy = uploadedBy;
    }

    public String getCurrentOrganization() {
        return currentOrganization;
    }

    public void setCurrentOrganization(String currentOrganization) {
        this.currentOrganization = currentOrganization;
    }

    public Integer getNoticePeriod() {
        return noticePeriod;
    }

    public void setNoticePeriod(Integer noticePeriod) {
        this.noticePeriod = noticePeriod;
    }

    public String getPostalCode() {
        return postalCode;
    }

    public void setPostalCode(String postalCode) {
        this.postalCode = postalCode;
    }

    public String getCurrentEmploymentStatus() {
        return currentEmploymentStatus;
    }

    public void setCurrentEmploymentStatus(String currentEmploymentStatus) {
        this.currentEmploymentStatus = currentEmploymentStatus;
    }

    public List<String> getLanguageSkills() {
        return languageSkills;
    }

    public void setLanguageSkills(List<String> languageSkills) {
        this.languageSkills = languageSkills;
    }

    public String getCurrentSalary() {
        return currentSalary;
    }

    public void setCurrentSalary(String currentSalary) {
        this.currentSalary = currentSalary;
    }

    public String getSalaryExpectation() {
        return salaryExpectation;
    }

    public void setSalaryExpectation(String salaryExpectation) {
        this.salaryExpectation = salaryExpectation;
    }

    public Double getRelevantExperience() {
        return relevantExperience;
    }

    public void setRelevantExperience(Double relevantExperience) {
        this.relevantExperience = relevantExperience;
    }

    public String getCountry() {
        return country;
    }

    public void setCountry(String country) {
        this.country = country;
    }

    public String getAvailableFrom() {
        return availableFrom;
    }

    public void setAvailableFrom(String availableFrom) {
        this.availableFrom = availableFrom;
    }

    public String getSalaryType() {
        return salaryType;
    }

    public void setSalaryType(String salaryType) {
        this.salaryType = salaryType;
    }

    public String getLocality() {
        return locality;
    }

    public void setLocality(String locality) {
        this.locality = locality;
    }

    public boolean isWillingToRelocate() {
        return willingToRelocate;
    }

    public void setWillingToRelocate(boolean willingToRelocate) {
        this.willingToRelocate = willingToRelocate;
    }

    public String getSummary() {
        return summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public String getLinkedinUrl() {
        return linkedinUrl;
    }

    public void setLinkedinUrl(String linkedinUrl) {
        this.linkedinUrl = linkedinUrl;
    }

    public String getHotlist() {
        return hotlist;
    }

    public void setHotlist(String hotlist) {
        // hotlist holds a named group (e.g. "Top Talent"). Reject blanks and the
        // boolean-coerced junk ("true"/"false") that leaks in when an importer sends
        // a JSON boolean for this String field — otherwise it surfaces as a phantom
        // "false" hotlist in the Candidate page sidebar.
        if (hotlist == null) {
            this.hotlist = null;
            return;
        }
        String t = hotlist.trim();
        this.hotlist = (t.isEmpty() || t.equalsIgnoreCase("true") || t.equalsIgnoreCase("false"))
                ? null
                : t;
    }

    public java.util.List<String> getHotlists() {
        return hotlists;
    }

    public void setHotlists(java.util.List<String> hotlists) {
        // Sanitize like setHotlist: drop blanks and boolean-coerced junk, trim, de-dupe
        // (case-insensitively) while preserving order.
        java.util.LinkedHashMap<String, String> seen = new java.util.LinkedHashMap<>();
        if (hotlists != null) {
            for (String h : hotlists) {
                if (h == null) continue;
                String t = h.trim();
                if (t.isEmpty() || t.equalsIgnoreCase("true") || t.equalsIgnoreCase("false")) continue;
                seen.putIfAbsent(t.toLowerCase(), t);
            }
        }
        this.hotlists = new java.util.ArrayList<>(seen.values());
    }

    public String getAssignedBy() {
        return assignedBy;
    }

    public void setAssignedBy(String assignedBy) {
        this.assignedBy = assignedBy;
    }

    public String getJobAssignedBy() {
        return jobAssignedBy;
    }

    public void setJobAssignedBy(String jobAssignedBy) {
        this.jobAssignedBy = jobAssignedBy;
    }

    // Getters and Setters
    public String getInterviewRound() {
        return interviewRound;
    }

    public void setInterviewRound(String interviewRound) {
        this.interviewRound = interviewRound;
    }

    public String getRoundStatus() {
        return roundStatus;
    }

    public void setRoundStatus(String roundStatus) {
        this.roundStatus = roundStatus;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public boolean isBlocked() {
        return blocked;
    }

    public void setBlocked(boolean blocked) {
        this.blocked = blocked;
    }

    public String getBlockReason() {
        return blockReason;
    }

    public void setBlockReason(String blockReason) {
        this.blockReason = blockReason;
    }

    public String getBlockedBy() {
        return blockedBy;
    }

    public void setBlockedBy(String blockedBy) {
        this.blockedBy = blockedBy;
    }

    public String getBlockedDate() {
        return blockedDate;
    }

    public void setBlockedDate(String blockedDate) {
        this.blockedDate = blockedDate;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getInterviewMeetingLink() {
        return interviewMeetingLink;
    }

    public void setInterviewMeetingLink(String interviewMeetingLink) {
        this.interviewMeetingLink = interviewMeetingLink;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public List<String> getSkills() {
        return skills;
    }

    public void setSkills(List<String> skills) {
        this.skills = skills;
    }

    public Double getExperience() {
        return experience;
    }

    public void setExperience(Double experience) {
        this.experience = experience;
    }

    public List<String> getEducation() {
        return education;
    }

    public void setEducation(List<String> education) {
        this.education = education;
    }

    public String getIndustry() {
        return industry;
    }

    public void setIndustry(String industry) {
        this.industry = industry;
    }

    public String getSource() {
        return source;
    }

    public void setSource(String source) {
        this.source = source;
    }

    public Double getConfidenceScore() {
        return confidenceScore;
    }

    public void setConfidenceScore(Double confidenceScore) {
        this.confidenceScore = confidenceScore;
    }

    public String getAuditLogId() {
        return auditLogId;
    }

    public void setAuditLogId(String auditLogId) {
        this.auditLogId = auditLogId;
    }

    public Integer getFitScore() {
        return fitScore;
    }

    public void setFitScore(Integer fitScore) {
        this.fitScore = fitScore;
    }

    public String getResumeId() {
        return resumeId;
    }

    public void setResumeId(String resumeId) {
        this.resumeId = resumeId;
    }

    public String getJobId() {
        return jobId;
    }

    public void setJobId(String jobId) {
        this.jobId = jobId;
    }

    public boolean isShortlisted() {
        return shortlisted;
    }

    public void setShortlisted(boolean shortlisted) {
        this.shortlisted = shortlisted;
    }

    public String getAvatar() {
        return avatar;
    }

    public void setAvatar(String avatar) {
        this.avatar = avatar;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public String getMatchReason() {
        return matchReason;
    }

    public void setMatchReason(String matchReason) {
        this.matchReason = matchReason;
    }

    public String getInterviewDate() {
        return interviewDate;
    }

    public void setInterviewDate(String interviewDate) {
        this.interviewDate = interviewDate;
    }

    public String getInterviewTime() {
        return interviewTime;
    }

    public void setInterviewTime(String interviewTime) {
        this.interviewTime = interviewTime;
    }

    public String getInterviewType() {
        return interviewType;
    }

    public void setInterviewType(String interviewType) {
        this.interviewType = interviewType;
    }

    public String getInterviewNotes() {
        return interviewNotes;
    }

    public void setInterviewNotes(String interviewNotes) {
        this.interviewNotes = interviewNotes;
    }

    public Long getSequenceId() {
        return sequenceId;
    }

    public void setSequenceId(Long sequenceId) {
        this.sequenceId = sequenceId;
    }

    public String getJapaneseLanguageProficiency() {
        return japaneseLanguageProficiency;
    }

    public void setJapaneseLanguageProficiency(String japaneseLanguageProficiency) {
        this.japaneseLanguageProficiency = japaneseLanguageProficiency;
    }

    public String getRejectedBy() {
        return rejectedBy;
    }

    public void setRejectedBy(String rejectedBy) {
        this.rejectedBy = rejectedBy;
    }

    public LocalDateTime getRejectedDate() {
        return rejectedDate;
    }

    public void setRejectedDate(LocalDateTime rejectedDate) {
        this.rejectedDate = rejectedDate;
    }
}
