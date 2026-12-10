package com.recruitai.agent.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;

public class CandidateDto {

    private String id;
    private Long sequenceId;

    @NotBlank(message = "Name is required. / Name must not exceed 100 characters")
    @Size(max = 100, message = "Name is required. / Name must not exceed 100 characters")
    @Pattern(regexp = "^[A-Za-z\\s.'-]+$", message = "Name is required. / Name must not exceed 100 characters")
    private String name;

    @Email(message = "Email should be valid")
    @NotBlank(message = "Email is required")
    @Pattern(regexp = "^$|^[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\\.)+[A-Za-z]{2,}$", message = "Email should be valid")
    private String email;

    private String role;

    @Pattern(regexp = "^$|^[+]?[0-9\\s\\-()]{10,20}$", message = "Enter a valid phone number (10-15 digits).")
    private String phone;
    private java.util.List<String> skills;

    @Min(value = 0, message = "Experience must be between 0 and 60.")
    @Max(value = 60, message = "Experience must be between 0 and 60.")
    private Double experience;
    private Integer fitScore;
    private String resumeId;
    private String avatar;
    private String status;
    private String previousStatus;
    private java.util.List<String> education;
    private String industry;
    private String source;
    private String interviewDate;
    private String interviewTime;
    private String interviewType;
    private String interviewNotes;
    private String interviewMeetingLink;
    private String appliedDate;
    private String createdAt;
    private String rejectionReason;
    private String rejectedBy;
    private String rejectedDate;
    private String jobId;
    private String interviewRound;
    private String roundStatus;
    private String currentOrganization;

    @Min(value = 0, message = "Notice must be between 0 and 365 days.")
    @Max(value = 365, message = "Notice must be between 0 and 365 days.")
    private Integer noticePeriod;
    private String postalCode;
    private String currentEmploymentStatus;
    private java.util.List<String> languageSkills;
    private String currentSalary;
    private String salaryExpectation;
    private Double relevantExperience;
    private String country;
    private String availableFrom;
    private String salaryType;
    private String locality;
    private boolean willingToRelocate;
    private String summary;
    private String linkedinUrl;
    private String hotlist;
    private java.util.List<String> hotlists;
    private String assignedBy;
    private String jobAssignedBy;
    private String assignedTo;
    private String uploadedBy;
    private String japaneseLanguageProficiency;
    private String visaType;
    private String visaValidity;
    private String reasonForChange;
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

    public java.util.List<String> getLanguageSkills() {
        return languageSkills;
    }

    public void setLanguageSkills(java.util.List<String> languageSkills) {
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
        this.hotlist = hotlist;
    }

    public java.util.List<String> getHotlists() {
        return hotlists;
    }

    public void setHotlists(java.util.List<String> hotlists) {
        this.hotlists = hotlists;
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

    // Constructors
    public CandidateDto() {
    }

    public CandidateDto(String name, String email) {
        this.name = name;
        this.email = email;
    }

    // Getters and Setters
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

    public String getInterviewMeetingLink() {
        return interviewMeetingLink;
    }

    public void setInterviewMeetingLink(String interviewMeetingLink) {
        this.interviewMeetingLink = interviewMeetingLink;
    }

    // Getters and Setters
    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public Long getSequenceId() {
        return sequenceId;
    }

    public void setSequenceId(Long sequenceId) {
        this.sequenceId = sequenceId;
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

    public java.util.List<String> getSkills() {
        return skills;
    }

    public void setSkills(java.util.List<String> skills) {
        this.skills = skills;
    }

    public Double getExperience() {
        return experience;
    }

    public void setExperience(Double experience) {
        this.experience = experience;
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

    public java.util.List<String> getEducation() {
        return education;
    }

    public void setEducation(java.util.List<String> education) {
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

    public String getAppliedDate() {
        return appliedDate;
    }

    public void setAppliedDate(String appliedDate) {
        this.appliedDate = appliedDate;
    }

    public String getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(String createdAt) {
        this.createdAt = createdAt;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public String getJobId() {
        return jobId;
    }

    public void setJobId(String jobId) {
        this.jobId = jobId;
    }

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

    private String matchReason;

    public String getMatchReason() {
        return matchReason;
    }

    public void setMatchReason(String matchReason) {
        this.matchReason = matchReason;
    }

    public String getJapaneseLanguageProficiency() {
        return japaneseLanguageProficiency;
    }

    public void setJapaneseLanguageProficiency(String japaneseLanguageProficiency) {
        this.japaneseLanguageProficiency = japaneseLanguageProficiency;
    }

    // --- Block fields ---
    private boolean blocked;
    private String blockReason;
    private String blockedBy;
    private String blockedDate;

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

    public String getRejectedBy() {
        return rejectedBy;
    }

    public void setRejectedBy(String rejectedBy) {
        this.rejectedBy = rejectedBy;
    }

    public String getRejectedDate() {
        return rejectedDate;
    }

    public void setRejectedDate(String rejectedDate) {
        this.rejectedDate = rejectedDate;
    }
}
