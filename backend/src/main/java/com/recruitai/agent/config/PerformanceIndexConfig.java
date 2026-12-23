package com.recruitai.agent.config;

import com.recruitai.agent.entity.Candidate;
import com.recruitai.agent.entity.Interview;
import com.recruitai.agent.entity.Job;
import com.recruitai.agent.entity.JobApplication;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.stereotype.Component;

import java.util.concurrent.CompletableFuture;

/**
 * Ensures secondary MongoDB indexes exist on commonly filtered/sorted fields
 * so dashboard aggregations and paginated queries stay fast without blocking startup.
 */
@Component
public class PerformanceIndexConfig {

    private static final Logger log = LoggerFactory.getLogger(PerformanceIndexConfig.class);

    private final MongoTemplate mongoTemplate;

    public PerformanceIndexConfig(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void ensureIndexesAsync() {
        CompletableFuture.runAsync(() -> {
            try {
                mongoTemplate.indexOps(Candidate.class)
                        .ensureIndex(new Index().on("status", Sort.Direction.ASC));
                mongoTemplate.indexOps(Candidate.class)
                        .ensureIndex(new Index().on("jobId", Sort.Direction.ASC));
                mongoTemplate.indexOps(Candidate.class)
                        .ensureIndex(new Index().on("createdAt", Sort.Direction.DESC));
                mongoTemplate.indexOps(Candidate.class)
                        .ensureIndex(new Index().on("updatedAt", Sort.Direction.DESC));

                mongoTemplate.indexOps(Job.class)
                        .ensureIndex(new Index().on("createdAt", Sort.Direction.DESC));
                mongoTemplate.indexOps(Job.class)
                        .ensureIndex(new Index().on("status", Sort.Direction.ASC));

                mongoTemplate.indexOps(Interview.class)
                        .ensureIndex(new Index().on("status", Sort.Direction.ASC)
                                .on("startTime", Sort.Direction.ASC));

                mongoTemplate.indexOps(JobApplication.class)
                        .ensureIndex(new Index().on("status", Sort.Direction.ASC));
                mongoTemplate.indexOps(JobApplication.class)
                        .ensureIndex(new Index().on("appliedDate", Sort.Direction.DESC));
                mongoTemplate.indexOps(JobApplication.class)
                        .ensureIndex(new Index().on("candidateId", Sort.Direction.ASC));
                log.info("Verified MongoDB performance indexes.");
            } catch (Exception e) {
                log.warn("Non-fatal error ensuring MongoDB performance indexes: {}", e.getMessage());
            }
        });
    }
}
