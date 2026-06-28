package sn.rts.cyberdefense.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private JwtService jwt;

    @BeforeEach
    void setUp() {
        jwt = new JwtService();
        ReflectionTestUtils.setField(jwt, "secret",
                "RTS-CyberDefense-SecretKey-2024-ESP-Dakar-M2GLSI-HS256-512bits!!");
        ReflectionTestUtils.setField(jwt, "expirationMs", 86_400_000L);
    }

    @Test
    void generatesTokenContainingUsernameAndRole() {
        String token = jwt.generate("analyste", "ANALYSTE");

        assertTrue(jwt.isValid(token));
        assertEquals("analyste", jwt.getUsername(token));
        assertEquals("ANALYSTE", jwt.getRole(token));
    }

    @Test
    void rejectsTamperedToken() {
        String token = jwt.generate("admin", "ADMIN");
        String tampered = token.substring(0, token.length() - 2) + "xx";

        assertFalse(jwt.isValid(tampered));
    }

    @Test
    void rejectsGarbageToken() {
        assertFalse(jwt.isValid("not-a-jwt"));
        assertFalse(jwt.isValid(""));
    }

    @Test
    void rejectsExpiredToken() {
        ReflectionTestUtils.setField(jwt, "expirationMs", -1_000L); // déjà expiré
        String token = jwt.generate("viewer", "VIEWER");

        assertFalse(jwt.isValid(token));
    }
}
