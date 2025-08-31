require("dotenv").config();
const createError = require("http-errors");
const express = require("express");
const path = require("path");
const cookieParser = require("cookie-parser");
const logger = require("morgan");
const mongoose = require("mongoose");
const session = require("express-session");
const passport = require("passport");
const flash = require("connect-flash");
const Category = require("./models/category");
var MongoStore = require("connect-mongo")(session); // v3 syntax
const connectDB = require("./config/db");

const app = express();
require("./config/passport");

// Connect to MongoDB
connectDB();

// View engine setup
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

// Admin route
const adminRouter = require("./routes/admin");
app.use("/admin", adminRouter);

// Middleware
app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

// Session configuration (v3 compatible)
app.use(
  session({
    secret: process.env.SESSION_SECRET || "fallbackSecret123", // mandatory secret
    resave: false,
    saveUninitialized: false,
    store: new MongoStore({
      mongooseConnection: mongoose.connection,
      collection: "sessions",
    }),
    cookie: { maxAge: 1000 * 60 * 60 * 3 }, // 3 hours
  })
);

app.use(flash());
app.use(passport.initialize());
app.use(passport.session());

// Global variables across routes
app.use(async (req, res, next) => {
  try {
    res.locals.login = req.isAuthenticated();
    res.locals.session = req.session;
    res.locals.currentUser = req.user;
    const categories = await Category.find({}).sort({ title: 1 }).exec();
    res.locals.categories = categories;
    next();
  } catch (error) {
    console.error(error);
    res.redirect("/");
  }
});

// Breadcrumbs helper
const get_breadcrumbs = function (url) {
  const rtn = [{ name: "Home", url: "/" }];
  let acc = "";
  const arr = url.substring(1).split("/");

  for (let i = 0; i < arr.length; i++) {
    acc = i !== arr.length - 1 ? acc + "/" + arr[i] : null;
    rtn[i + 1] = {
      name: arr[i].charAt(0).toUpperCase() + arr[i].slice(1),
      url: acc,
    };
  }
  return rtn;
};

app.use((req, res, next) => {
  req.breadcrumbs = get_breadcrumbs(req.originalUrl);
  next();
});

// Routes configuration
const indexRouter = require("./routes/index");
const productsRouter = require("./routes/products");
const usersRouter = require("./routes/user");
const pagesRouter = require("./routes/pages");

app.use("/products", productsRouter);
app.use("/user", usersRouter);
app.use("/pages", pagesRouter);
app.use("/", indexRouter);

// Catch 404 and forward to error handler
app.use((req, res, next) => {
  next(createError(404));
});

// Error handler
app.use((err, req, res, next) => {
  res.locals.message = err.message;
  res.locals.error = req.app.get("env") === "development" ? err : {};
  res.status(err.status || 500);
  res.render("error");
});

// Start server
const port = process.env.PORT || 3000;
app.set("port", port);
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});

module.exports = app;
