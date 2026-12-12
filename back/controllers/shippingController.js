const ShippingService = require("../services/shippingService.js");

const ShippingController = {
  // GET /shipping/calculate?cp=3100
  calculate: async (req, res) => {
    const cp = req.query.cp ?? req.body?.cp;
    res.status(200).json(await ShippingService.quote(cp));
  },
};

module.exports = ShippingController;
