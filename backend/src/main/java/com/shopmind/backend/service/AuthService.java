package com.shopmind.backend.service;

import com.shopmind.backend.dto.AuthResponse;
import com.shopmind.backend.dto.AuthResult;
import com.shopmind.backend.dto.LoginRequest;
import com.shopmind.backend.dto.RegisterRequest;
import com.shopmind.backend.entity.PasswordResetToken;
import com.shopmind.backend.entity.Role;
import com.shopmind.backend.entity.User;
import com.shopmind.backend.exception.UnauthorizedException;
import com.shopmind.backend.exception.UserAlreadyExistsException;
import com.shopmind.backend.repository.PasswordResetTokenRepository;
import com.shopmind.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private RefreshTokenService refreshTokens;

    @Autowired
    private PasswordResetTokenRepository passwordResetTokens;

    @Autowired
    private EmailService emailService;

    @Autowired
    private AuthenticationManager authenticationManager;

    @Value("${app.password-reset.expiration-minutes:15}")
    private long resetExpirationMinutes;

    public AuthResponse register(RegisterRequest request) {
        return register(request, null).response();
    }

    public AuthResult register(RegisterRequest request, String userAgent) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new UserAlreadyExistsException(request.getEmail());
        }

        User user = User.builder()
                .fullName(request.getFullName())
                .email(request.getEmail())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .role(Role.USER)
                .build();

        userRepository.save(user);

        return issue(user, userAgent);
    }

    public AuthResponse login(LoginRequest request) {
        return login(request, null).response();
    }

    public AuthResult login(LoginRequest request, String userAgent) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.getEmail(),
                        request.getPassword()
                )
        );

        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new UnauthorizedException("Utilisateur non trouvé"));

        return issue(user, userAgent);
    }

    @Transactional(noRollbackFor = UnauthorizedException.class)
    public AuthResult refresh(String rawRefreshToken, String userAgent) {
        UUID userId = refreshTokens.consume(rawRefreshToken);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("User no longer exists"));
        return issue(user, userAgent);
    }

    public void logout(String rawRefreshToken) {
        logout(rawRefreshToken, null);
    }

    @Transactional
    public void logout(String rawRefreshToken, User user) {
        UUID userId = null;
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            userId = refreshTokens.revoke(rawRefreshToken);
        }
        if (user != null) {
            userId = user.getId();
        }
        if (userId != null) {
            userRepository.findById(userId).ifPresent(u -> {
                u.setTokenInvalidBefore(java.time.Instant.now());
                userRepository.save(u);
            });
        }
    }

    @Transactional
    public void logoutAll(UUID userId) {
        refreshTokens.revokeAll(userId);
        if (userId != null) {
            userRepository.findById(userId).ifPresent(u -> {
                u.setTokenInvalidBefore(java.time.Instant.now());
                userRepository.save(u);
            });
        }
    }

    @Transactional
    public void forgotPassword(String email, String frontendBaseUrl) {
        String normalizedEmail = email == null ? "" : email.trim().toLowerCase();
        Optional<User> userOpt = userRepository.findByEmail(normalizedEmail);
        if (userOpt.isEmpty()) {
            return;
        }

        User user = userOpt.get();
        passwordResetTokens.invalidateAllByUserId(user.getId());

        byte[] randomBytes = new byte[32];
        SECURE_RANDOM.nextBytes(randomBytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);

        PasswordResetToken resetToken = new PasswordResetToken();
        resetToken.setUserId(user.getId());
        resetToken.setTokenHash(RefreshTokenService.hash(rawToken));
        resetToken.setExpiresAt(Instant.now().plus(resetExpirationMinutes, ChronoUnit.MINUTES));
        resetToken.setUsed(false);
        passwordResetTokens.save(resetToken);

        String resetLink = frontendBaseUrl + "/auth/reset-password?token=" + rawToken;
        emailService.sendPasswordResetEmail(user.getEmail(), user.getFullName(), resetLink);
    }

    @Transactional(readOnly = true)
    public boolean isResetTokenValid(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return false;
        }
        return passwordResetTokens.findReadOnlyByTokenHash(RefreshTokenService.hash(rawToken))
                .filter(t -> !t.isUsed() && t.getExpiresAt().isAfter(Instant.now()))
                .isPresent();
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new IllegalArgumentException("Lien de réinitialisation invalide ou expiré.");
        }

        PasswordResetToken resetToken = passwordResetTokens
                .findByTokenHash(RefreshTokenService.hash(rawToken))
                .orElseThrow(() -> new IllegalArgumentException("Lien de réinitialisation invalide ou expiré."));

        if (resetToken.isUsed() || resetToken.getExpiresAt().isBefore(Instant.now())) {
            throw new IllegalArgumentException("Lien de réinitialisation invalide ou expiré.");
        }

        User user = userRepository.findById(resetToken.getUserId())
                .orElseThrow(() -> new IllegalArgumentException("Utilisateur introuvable."));

        resetToken.setUsed(true);
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setTokenInvalidBefore(Instant.now());
        userRepository.save(user);
        refreshTokens.revokeAll(user.getId());
    }

    private AuthResult issue(User user, String userAgent) {
        String access = jwtService.generateToken(user);
        String refresh = refreshTokens.create(user.getId(), userAgent);
        return new AuthResult(
                new AuthResponse(access, user.getEmail(), user.getFullName(), user.getRole().name()),
                refresh);
    }
}
