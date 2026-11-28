const { handler } = require("../netlify/functions/send-push.js");

module.exports = async (req, res) => {
  try {
    const event = {
      httpMethod: req.method,
      headers: req.headers || {},
      queryStringParameters: req.query || {},
      body: typeof req.body === "string" ? req.body : req.body ? JSON.stringify(req.body) : "",
      isBase64Encoded: false,
    };
    const result = await handler(event, {});
    if (result?.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        if (v !== undefined) res.setHeader(k, v);
      }
    }
    const status = result?.statusCode || 200;
    if (result?.isBase64Encoded && result?.body) {
      return res.status(status).send(Buffer.from(result.body, "base64"));
    }
    return res.status(status).send(result?.body || "");
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
