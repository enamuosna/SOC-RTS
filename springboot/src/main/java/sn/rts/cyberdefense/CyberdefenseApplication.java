package sn.rts.cyberdefense;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class CyberdefenseApplication {
    public static void main(String[] args) {
        SpringApplication.run(CyberdefenseApplication.class, args);
    }
}
