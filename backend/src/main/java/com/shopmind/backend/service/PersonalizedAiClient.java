package com.shopmind.backend.service;

import com.shopmind.backend.dto.InteractionEvent;
import com.shopmind.backend.dto.PersonalizedAiRequest;
import com.shopmind.backend.dto.PersonalizedAiResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class PersonalizedAiClient {
    private final RestClient client;
    private final String key;

    public PersonalizedAiClient(@Value("${shopmind.ai.base-url}") String baseUrl,@Value("${shopmind.ai.internal-key:}") String key) {
        this.key = key;
        var requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(2000);
        requestFactory.setReadTimeout(5000);
        this.client = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
    }

    public PersonalizedAiResponse recommend(List<InteractionEvent> history, int limit) {
        if (key == null || key.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Clé interne IA non configurée");
        }
        try {
            PersonalizedAiResponse result = client.post()
                    .uri("/api/v1/recommendations/personalized")
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("X-Internal-Key", key)
                    .body(new PersonalizedAiRequest(history, limit))
                    .retrieve()
                    .body(PersonalizedAiResponse.class);
            if (result == null || result.recommendations() == null) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                        "Réponse IA vide");
            }
            return result;
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Service IA temporairement indisponible", ex);
        }
    }
}
