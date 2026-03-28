require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");

const User = require("./models/User");
const Restaurant = require("./models/Restaurant");
const Favorite = require("./models/favorite");
const Review = require("./models/Review");
const Admin = require("./models/Admin");

const app = express();

/* ---------------- MIDDLEWARE ---------------- */
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use(express.static("public"));

app.set("view engine", "ejs");

/* ---------------- MULTER ---------------- */
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "./public/images"),
  filename: (req, file, cb) =>
    cb(null, Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage });

/* ---------------- AUTH ---------------- */
function authMiddleware(req, res, next) {
  const token = req.cookies.token;
  if (!token) return res.redirect("/login");

  try {
    const data = jwt.verify(token, process.env.SECRET_KEY);
    req.userEmail = data.email;
    next();
  } catch {
    res.redirect("/login");
  }
}

function adminAuth(req, res, next) {
  if (req.cookies.admin === "true") return next();
  res.redirect("/admin");
}

/* ---------------- DB ---------------- */
mongoose
  .connect(process.env.MONGO_URL)
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.error(err));

/* ---------------- ROUTES ---------------- */

app.get("/", (req, res) => res.render("landing"));

/* AUTH */
app.get("/signup", (req, res) => res.render("signup", { error: null }));

app.post("/signup", async (req, res) => {
  const { name, email, password } = req.body;
  const exists = await User.findOne({ email });
  if (exists) return res.render("signup", { error: "Email already exists" });

  const hashed = await bcrypt.hash(password, 10);
  await User.create({ name, email, password: hashed });
  res.redirect("/login");
});

app.get("/login", (req, res) => res.render("login"));

app.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.send("Invalid credentials");

  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.send("Invalid credentials");

  const token = jwt.sign({ email }, process.env.SECRET_KEY);
  res.cookie("token", token, { httpOnly: true });
  res.redirect("/dashboard");
});

app.get("/logout", (req, res) => {
  res.clearCookie("token");
  res.redirect("/login");
});

/* DASHBOARD */
app.get("/dashboard", authMiddleware, async (req, res) => {
  const restaurants = await Restaurant.find().limit(6).lean();
  res.render("dashboard", { restaurants });
});

/* ADD RESTAURANT */
app.get("/add-restaurant", authMiddleware, (req, res) =>
  res.render("add-restaurant")
);

app.post(
  "/add-restaurant",
  authMiddleware,
  upload.single("image"),
  async (req, res) => {
    const { name, cuisine, rating, address } = req.body;
    const image = req.file ? req.file.filename : null;

    await Restaurant.create({ name, cuisine, rating, address, image });
    res.redirect("/restaurants");
  }
);

/* RESTAURANTS LIST */
app.get("/restaurants", async (req, res) => {
  const { search = "", cuisine, rating, sort, page = 1 } = req.query;

  const filter = {};
  if (search) {
    filter.$or = [
      { name: new RegExp(search, "i") },
      { cuisine: new RegExp(search, "i") },
      { address: new RegExp(search, "i") },
    ];
  }

  if (cuisine && cuisine !== "all") filter.cuisine = cuisine;
  if (rating && rating !== "all") filter.rating = Number(rating);

  let sortOption = {};
  if (sort === "rating_desc") sortOption.rating = -1;
  if (sort === "rating_asc") sortOption.rating = 1;
  if (sort === "name_asc") sortOption.name = 1;
  if (sort === "name_desc") sortOption.name = -1;

  const limit = 6;
  const skip = (page - 1) * limit;

  const [restaurants, total] = await Promise.all([
    Restaurant.find(filter).sort(sortOption).skip(skip).limit(limit).lean(),
    Restaurant.countDocuments(filter),
  ]);

  res.render("restaurants", {
    restaurants,
    totalPages: Math.ceil(total / limit),
    currentPage: Number(page),
  });
});

/* RESTAURANT DETAILS */
app.get("/restaurant/:id", async (req, res) => {
  const restaurant = await Restaurant.findById(req.params.id).lean();
  const reviews = await Review.find({ restaurantId: req.params.id }).lean();

  res.render("restaurant-details", { restaurant, reviews });
});

/* REVIEW */
app.post("/restaurant/:id/review", authMiddleware, async (req, res) => {
  await Review.create({
    restaurantId: req.params.id,
    userEmail: req.userEmail,
    rating: req.body.rating,
    comment: req.body.comment,
  });

  res.redirect(`/restaurant/${req.params.id}`);
});

/* FAVORITES */
app.post("/favorite/:id", authMiddleware, async (req, res) => {
  const exists = await Favorite.findOne({
    userEmail: req.userEmail,
    restaurantId: req.params.id,
  });

  if (exists) await Favorite.deleteOne({ _id: exists._id });
  else
    await Favorite.create({
      userEmail: req.userEmail,
      restaurantId: req.params.id,
    });

  res.redirect(`/restaurant/${req.params.id}`);
});

/* ADMIN */
app.get("/admin", (req, res) => res.render("admin-login"));

app.post("/admin/login", async (req, res) => {
  const { email, password } = req.body;
  const admin = await Admin.findOne({ email });

  if (!admin || admin.password !== password)
    return res.send("Invalid credentials");

  res.cookie("admin", "true", { httpOnly: true });
  res.redirect("/admin/dashboard");
});

app.get("/admin/dashboard", adminAuth, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalRestaurants = await Restaurant.countDocuments();
    const totalReviews = await Review.countDocuments();
    const totalFavorites = await Favorite.countDocuments();
    const restaurants = await Restaurant.find().lean();

    res.render("admin-dashboard", {
      totalUsers,
      totalRestaurants,
      totalReviews,
      totalFavorites,
      restaurants
    });
  } catch (err) {
    console.error("Admin dashboard error:", err);
    res.status(500).send("Admin dashboard error");
  }
});


const PORT = process.env.PORT || 5055;

app.listen(PORT, () => {
  console.log("=================================");
  console.log(`🚀 Server running at:`);
  console.log(`👉 http://localhost:${PORT}`);
  console.log("=================================");
});
