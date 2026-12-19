package demo;

import java.util.concurrent.*;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.ResponseEntity;
import static org.junit.jupiter.api.Assertions.*;
import static demo.Transit.*;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties="spring.datasource.url=jdbc:h2:mem:tests")
class TransitTest {
    @Autowired TestRestTemplate http;
    ResponseEntity<Receipt> send(String id, int n) {
        return http.postForEntity("/scans", new Scan(id,n,Stage.values()[n]), Receipt.class);
    }

    @Test void missingMiddle() {
        assertEquals("buffered",send("T1",3).getBody().outcome());
        assertEquals(new State(1,Stage.PICKED_UP,1),send("T1",1).getBody().state());
        assertEquals("duplicate",send("T1",1).getBody().outcome());
        assertEquals(new State(3,Stage.DELIVERED,0),send("T1",2).getBody().state());
        assertEquals(409,http.postForEntity("/scans", new Scan("T1",2,Stage.DELIVERED),
            String.class).getStatusCode().value());
        assertEquals(3,http.getForObject("/shipments/T1", State.class).revision());
    }

    @Test void rollbackAndValidation() {
        assertEquals(422,http.postForEntity("/scans",new Scan("T2",1,Stage.DELIVERED),
            String.class).getStatusCode().value());
        assertEquals(404,http.getForEntity("/shipments/T2",String.class).getStatusCode().value());
        assertEquals(400,http.postForEntity("/scans",new Scan("!",1,Stage.NEW),
            String.class).getStatusCode().value());
    }

    @Test void parallelDuplicates() throws Exception {
        try(var pool=Executors.newFixedThreadPool(12)) {
            var barrier=new CyclicBarrier(12);
            var results=pool.invokeAll(IntStream.range(0,12)
                .<Callable<String>>mapToObj(i->()->{
                    barrier.await(10,TimeUnit.SECONDS);
                    return send("T3",1).getBody().outcome();
                }).toList());
            int applied=0;
            for(var result:results) {
                if("applied".equals(result.get())) applied++;
                else assertEquals("duplicate",result.get());
            }
            assertEquals(1,applied);
        }
    }
}
