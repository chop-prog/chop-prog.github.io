package demo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named="TEST_PLATFORM",matches="yes")
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
@EmbeddedKafka(kraft=true,partitions=1,topics="wallet.events",
    bootstrapServersProperty="spring.kafka.bootstrap-servers")
class ApiTest {
    @Autowired TestRestTemplate http;
    @Autowired JdbcTemplate db;
    @Test void transfer() throws Exception {
        UUID id=UUID.randomUUID();
        var body=Map.of("id",id,"sender",1,"amount",10);
        long before=db.queryForObject("select balance from wallets where id=1",Long.class);
        for(int i=0;i<2;i++) assertEquals(200,http.postForEntity("/api/bank",body,String.class).getStatusCode().value());
        assertEquals(before-10,db.queryForObject("select balance from wallets where id=1",Long.class));
        assertEquals(160000L,db.queryForObject("select sum(balance) from wallets",Long.class));
        assertEquals(409,http.postForEntity("/api/bank",Map.of("id",id,"sender",2,"amount",1),String.class).getStatusCode().value());
        assertEquals(422,http.postForEntity("/api/bank",Map.of("id",UUID.randomUUID(),"sender",1,"amount",160000),String.class).getStatusCode().value());
        for(int n=0;n<100;n++){
            if(db.queryForObject("select published from transfers where id=?",Boolean.class,id))return;
            Thread.sleep(150);
        }
        fail("No Kafka acknowledgement");
    }
    @Test void review() {
        String path="/api/forge";
        assertEquals(401,http.getForEntity(path,String.class).getStatusCode().value());
        var author=http.withBasicAuth("alex","demo");
        var peer=http.withBasicAuth("mira","demo");
        assertEquals(200,author.postForEntity(path,Map.of("action","create","title","API"),String.class).getStatusCode().value());
        long id=db.queryForObject("select max(id) from reviews",Long.class);
        var approve=Map.of("id",id,"action","approve");
        var merge=Map.of("id",id,"action","merge");
        assertEquals(409,author.postForEntity(path,approve,String.class).getStatusCode().value());
        assertEquals(409,author.postForEntity(path,merge,String.class).getStatusCode().value());
        assertEquals(200,peer.postForEntity(path,approve,String.class).getStatusCode().value());
        assertEquals(200,author.postForEntity(path,merge,String.class).getStatusCode().value());
        assertEquals(3,db.queryForObject("select count(*) from review_history where review_id=?",Integer.class,id));
    }
}
