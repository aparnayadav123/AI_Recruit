package com.recruitai.agent.exception;

import com.recruitai.agent.controller.AuthController;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class GlobalExceptionHandlerTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        this.mockMvc = MockMvcBuilders.standaloneSetup(new AuthController())
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("TC-AUTH-04: Malformed / truncated JSON on /api/auth/login returns 400 without internals")
    void malformedJsonReturns400WithoutStackTrace() throws Exception {
        String truncatedJson = "{\"email\": \"demo@recruitai.com\", \"pass";

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(truncatedJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("error"))
                .andExpect(jsonPath("$.message").value("Invalid JSON format or malformed request body."))
                .andReturn();

        String body = result.getResponse().getContentAsString();
        Pattern forbiddenInternals = Pattern.compile("Exception|\\bat [a-z]+\\.[a-z]+|org\\.springframework|com\\.mongodb", Pattern.CASE_INSENSITIVE);
        assertThat(forbiddenInternals.matcher(body).find()).isFalse();
    }
}
