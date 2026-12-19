CREATE TABLE IF NOT EXISTS shipment (
  tracking VARCHAR(40) PRIMARY KEY,
  revision INT DEFAULT 0 NOT NULL,
  stage VARCHAR(24) DEFAULT 'NEW' NOT NULL
);
CREATE TABLE IF NOT EXISTS journal (
  tracking VARCHAR(40) REFERENCES shipment(tracking),
  revision INT NOT NULL,
  stage VARCHAR(24) NOT NULL,
  PRIMARY KEY(tracking, revision)
);
