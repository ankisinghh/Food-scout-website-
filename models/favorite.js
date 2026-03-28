const mongoose = require("mongoose");

const favoriteSchema = new mongoose.Schema({
  userEmail: { type: String, required: true },
  restaurantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Restaurant",
    required: true
  }
});

module.exports = mongoose.model("Favorite", favoriteSchema);
