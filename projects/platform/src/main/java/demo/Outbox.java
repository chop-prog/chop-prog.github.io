package demo;

import java.util.concurrent.TimeUnit;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
class Outbox {
    final JdbcTemplate db;
    final KafkaTemplate<String,String> kafka;
    Outbox(JdbcTemplate db,KafkaTemplate<String,String> kafka){this.db=db;this.kafka=kafka;}

    // At-least-once. A receiver must deduplicate by the transfer UUID.
    @Scheduled(fixedDelay=1500)
    public void flush() throws Exception {
        for(var event:db.queryForList("""
            select id,json_build_object('id',id,'sender',sender,'amount',amount)::text as payload
            from transfers where not published order by created limit 32
            """)) {
            kafka.send("wallet.events",event.get("id").toString(),event.get("payload").toString())
                .get(5,TimeUnit.SECONDS);
            db.update("update transfers set published=true where id=?",event.get("id"));
        }
    }
}
