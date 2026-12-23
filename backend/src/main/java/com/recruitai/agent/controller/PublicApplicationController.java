package com.recruitai.agent.controller;

import com.recruitai.agent.entity.Candidate;
import com.recruitai.agent.service.ResumeService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Public ingestion endpoint for the OryFolks website application form (oryfolks.com/apply).
 * Supports both multipart/form-data (with resumeFile or file) and application/json payloads.
 */
@RestController
@RequestMapping("/api")
public class PublicApplicationController {

    @Autowired
    private ResumeService resumeService;

    @PostMapping(
            value = {"/resume", "/public/apply", "/applications/oryfolks-apply"},
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> submitMultipartApplication(
            @RequestParam("name") String name,
            @RequestParam("email") String email,
            @RequestParam(value = "phone", required = false) String phone,
            @RequestParam(value = "position", required = false) String position,
            @RequestParam(value = "experience", required = false) String experience,
            @RequestParam(value = "education", required = false) String education,
            @RequestParam(value = "skills", required = false) String skills,
            @RequestParam(value = "source", defaultValue = "OryFolks") String source,
            @RequestParam(value = "resumeFile", required = false) MultipartFile resumeFile,
            @RequestParam(value = "file", required = false) MultipartFile file) throws IOException {

        MultipartFile resolvedFile = (resumeFile != null && !resumeFile.isEmpty()) ? resumeFile : file;
        Candidate saved = resumeService.submitExternalApplication(
                name, email, phone, position, experience, education, skills, source, resolvedFile);

        return ResponseEntity.status(HttpStatus.CREATED).body(buildResponse(saved));
    }

    @PostMapping(
            value = {"/public/apply", "/applications/oryfolks-apply"},
            consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> submitJsonApplication(
            @RequestBody Map<String, Object> body) throws IOException {

        String name = stringField(body, "name");
        String email = stringField(body, "email");
        String phone = stringField(body, "phone");
        String position = stringField(body, "position");
        String experience = stringField(body, "experience");
        String education = stringField(body, "education");
        String skills = stringField(body, "skills");
        String source = stringField(body, "source");

        Candidate saved = resumeService.submitExternalApplication(
                name, email, phone, position, experience, education, skills, source, null);

        return ResponseEntity.status(HttpStatus.CREATED).body(buildResponse(saved));
    }

    private String stringField(Map<String, Object> body, String key) {
        if (body == null) return null;
        Object val = body.get(key);
        return val != null ? String.valueOf(val) : null;
    }

    private Map<String, Object> buildResponse(Candidate saved) {
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("ok", true);
        res.put("message", "Application submitted successfully");
        res.put("id", saved.getId());
        res.put("candidateId", saved.getId());
        res.put("sequenceId", saved.getSequenceId());
        res.put("name", saved.getName());
        res.put("email", saved.getEmail());
        res.put("role", saved.getRole());
        res.put("source", saved.getSource());
        res.put("fitScore", saved.getFitScore());
        res.put("resumeId", saved.getResumeId());
        res.put("candidate", saved);
        return res;
    }
}
