package com.shopmind.backend.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${app.mail.from:no-reply@eshop.local}")
    private String fromAddress;

    @Value("${app.password-reset.expiration-minutes:15}")
    private long expirationMinutes;

    @Async
    public void sendPasswordResetEmail(String toEmail, String fullName, String resetLink) {
        String safeName = HtmlUtils.htmlEscape(fullName != null ? fullName : "");
        String safeLink = HtmlUtils.htmlEscape(resetLink);

        String html = """
                <div style="font-family:Inter,Arial,sans-serif;background-color:#F5F5F5;padding:32px 16px;">
                  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:16px;padding:32px;border:1px solid #E5E7EB;">
                    <div style="font-size:26px;font-weight:800;margin-bottom:20px;">
                      <span style="color:#FF6A00;">E</span><span style="color:#1A1A1A;">Shop</span>
                    </div>
                    <h2 style="color:#1A1A1A;font-size:20px;margin:0 0 12px;">Password Reset Request</h2>
                    <p style="color:#6B6B6B;font-size:14px;line-height:1.6;margin:0 0 20px;">
                      Hello %s,<br/>
                      We received a request to reset your EShop password. Click the button below to choose a new password.
                      This link will expire in <strong>%d minutes</strong>.
                    </p>
                    <div style="text-align:center;margin:28px 0;">
                      <a href="%s"
                         style="display:inline-block;background-color:#FF6A00;color:#FFFFFF;font-weight:600;
                                font-size:14px;text-decoration:none;padding:12px 28px;border-radius:10px;">
                        Reset Password
                      </a>
                    </div>
                    <p style="color:#6B6B6B;font-size:12px;line-height:1.5;margin:0 0 8px;">
                      If the button does not work, copy and paste this link into your browser:
                    </p>
                    <p style="color:#FF6A00;font-size:12px;word-break:break-all;margin:0 0 20px;">%s</p>
                    <hr style="border:none;border-top:1px solid #E5E7EB;margin:20px 0;"/>
                    <p style="color:#9CA3AF;font-size:12px;margin:0;">
                      If you did not request a password reset, you can safely ignore this email.
                    </p>
                  </div>
                </div>
                """.formatted(safeName, expirationMinutes, safeLink, safeLink);

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");
            helper.setFrom(fromAddress);
            helper.setTo(toEmail);
            helper.setSubject("EShop — Reset your password");
            helper.setText(html, true);
            mailSender.send(message);
            log.info("Password reset email sent to {}", toEmail);
        } catch (MessagingException | MailException ex) {
            log.error("Failed to send password reset email to {}: {}", toEmail, ex.getMessage());
        }
    }
}
