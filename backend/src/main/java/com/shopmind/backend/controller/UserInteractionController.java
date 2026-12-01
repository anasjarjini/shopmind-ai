package com.shopmind.backend.controller;

import com.shopmind.backend.dto.InteractionRequest;
import com.shopmind.backend.entity.User;
import com.shopmind.backend.service.UserInteractionService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/interactions")
@PreAuthorize("isAuthenticated()")
public class UserInteractionController {
    
    private final UserInteractionService service;

    public UserInteractionController(UserInteractionService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<Void> record(@AuthenticationPrincipal User user,@Valid @RequestBody InteractionRequest request) {
        service.record(user.getUsername(), request);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/me")
    public ResponseEntity<Void> deleteMyHistory(@AuthenticationPrincipal User user) {
        service.clear(user.getUsername());
        return ResponseEntity.noContent().build();
    }
}
