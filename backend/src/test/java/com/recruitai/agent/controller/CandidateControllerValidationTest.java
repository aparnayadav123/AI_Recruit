package com.recruitai.agent.controller;

import com.recruitai.agent.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class CandidateControllerValidationTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        this.mockMvc = MockMvcBuilders.standaloneSetup(new CandidateController())
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("TC-CAND-03 / Bug-003: POST /api/candidates with missing name returns 400 with standard error envelope")
    void createCandidateMissingNameReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"email\": \"valid.candidate@example.com\"}";

        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.details.name").isNotEmpty());
    }

    @Test
    @DisplayName("TC-CAND-02 / Bug-002: POST /api/candidates with invalid email returns 400 with standard error envelope")
    void createCandidateInvalidEmailReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"name\": \"John Doe\", \"email\": \"not-an-email\"}";

        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value("Email should be valid"))
                .andExpect(jsonPath("$.details.email").value("Email should be valid"));
    }

    @Test
    @DisplayName("TC-CAND-02: POST /api/candidates with domainless email returns 400 with standard error envelope")
    void createCandidateDomainlessEmailReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"name\": \"John Doe\", \"email\": \"john@domain\"}";

        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value("Email should be valid"));
    }

    @Test
    @DisplayName("POST /api/candidates with invalid phone returns 400 with standard error envelope")
    void createCandidateInvalidPhoneReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"name\": \"John Doe\", \"email\": \"john@example.com\", \"phone\": \"123\"}";

        mockMvc.perform(post("/api/candidates")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    @DisplayName("PUT /api/candidates/{id} with missing name returns 400 with standard error envelope")
    void updateCandidateMissingNameReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"email\": \"john@example.com\"}";

        mockMvc.perform(put("/api/candidates/CAN-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    @DisplayName("POST /api/candidates/{id}/reject with short reason returns 400 with standard error envelope")
    void rejectCandidateShortReasonReturnsStandardErrorEnvelope() throws Exception {
        String payload = "{\"reason\": \"no\"}";

        mockMvc.perform(post("/api/candidates/CAN-1/reject")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").value("Please provide a reason of at least 5 characters."));
    }

    @Test
    @DisplayName("DELETE /api/candidates/{id} without Manager/Admin role returns 403 with standard error envelope")
    void deleteCandidateForbiddenReturnsStandardErrorEnvelope() throws Exception {
        mockMvc.perform(delete("/api/candidates/CAN-1"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.code").value("DELETE_FORBIDDEN_HR"));
    }
}
