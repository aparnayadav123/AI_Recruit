# RecruitAI backend — container image for Render (or any Docker host).
# Multi-stage: build the Spring Boot fat jar with Maven, then run it on a small JRE.

# ---- Stage 1: build ----
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app

# Use Google's Maven Central GCS mirror so shared CI/Render build IPs avoid HTTP 429 rate limits.
COPY maven-settings.xml /root/.m2/settings.xml

COPY pom.xml .
# Cache dependencies separately from source so code-only commits reuse the Docker layer.
RUN mvn -B dependency:resolve dependency:resolve-plugins
COPY src ./src
RUN mkdir -p data
RUN mvn -B clean package -DskipTests

# ---- Stage 2: run ----
FROM eclipse-temurin:17-jre
WORKDIR /app
RUN mkdir -p data
COPY --from=build /app/target/agent-0.0.1-SNAPSHOT.jar app.jar
ENV JAVA_OPTS="-XX:MaxRAMPercentage=50.0 -XX:+UseSerialGC -XX:MaxMetaspaceSize=128m -Xss512k -XX:+ExitOnOutOfMemoryError"
EXPOSE 8089
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]
