package com.recruitai.agent.entity;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;

import java.io.IOException;

@JsonDeserialize(using = SkillWeight.Deserializer.class)
public class SkillWeight {
    @JsonAlias({ "skill" })
    private String name;
    private int weight; // 1-100

    public SkillWeight() {
    }

    public SkillWeight(String name) {
        this.name = name;
        this.weight = 50;
    }

    public SkillWeight(String name, int weight) {
        this.name = name;
        this.weight = weight;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public int getWeight() {
        return weight;
    }

    public void setWeight(int weight) {
        this.weight = weight;
    }

    /**
     * Accepts either a plain skill name string (e.g. "Java") or an object
     * (e.g. {"name": "Java", "weight": 80}) when deserializing job payloads.
     */
    public static class Deserializer extends JsonDeserializer<SkillWeight> {
        @Override
        public SkillWeight deserialize(JsonParser p, DeserializationContext ctxt) throws IOException {
            if (p.currentToken() == JsonToken.VALUE_STRING) {
                String raw = p.getValueAsString();
                return new SkillWeight(raw == null ? null : raw.trim(), 50);
            }
            if (p.currentToken() == JsonToken.START_OBJECT) {
                JsonNode node = p.getCodec().readTree(p);
                String name = null;
                if (node.hasNonNull("name")) {
                    name = node.get("name").asText();
                } else if (node.hasNonNull("skill")) {
                    name = node.get("skill").asText();
                }
                int weight = node.has("weight") && node.get("weight").isNumber()
                        ? node.get("weight").asInt()
                        : 50;
                return new SkillWeight(name, weight);
            }
            return (SkillWeight) ctxt.handleUnexpectedToken(SkillWeight.class, p);
        }
    }
}
