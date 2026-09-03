const http = require('http');

const data = JSON.stringify({
  amount: 3000
});

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/v2/allocate',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': data.length
  }
};

const req = http.request(options, res => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    const result = JSON.parse(body);
    console.log("=== ALLOCATION RESULT ===");
    console.log("Status Code:", res.statusCode);
    console.log("Split of 3000€:");
    console.log("- Equity:", result.split.equity.amount.toFixed(2), "€ (Lots:", result.split.equity.lots, ")");
    console.log("- Bond:", result.split.bond.amount.toFixed(2), "€ (Lots:", result.split.bond.lots, ")");
    console.log("- Gold:", result.split.gold.amount.toFixed(2), "€ (Lots:", result.split.gold.lots, ")");
    console.log("- Cash Buffer:", result.split.cashBuffer.toFixed(2), "€");
    console.log("Explanation:", result.explanation);
  });
});

req.on('error', error => {
  console.error("Connection failed:", error.message);
});

req.write(data);
req.end();
