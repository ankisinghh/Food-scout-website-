const mongoose = require("mongoose");

const restaurantSchema = new mongoose.Schema({
  name: { type: String, required: true },
  cuisine: { type: String, required: true },
  rating: { type: Number, required: true },
  address: { type: String, required: true },
  image: { type: String }
});

reviews: [
  {
    user: String,
    rating: Number,
    comment: String,
    date: { type: Date, default: Date.now }
  }
]


module.exports = mongoose.model("Restaurant", restaurantSchema);
restaurantSchema.index({ name: "text", cuisine: "text", address: "text" });
