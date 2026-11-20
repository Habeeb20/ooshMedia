// // config/swagger.js
// import swaggerJsdoc from "swagger-jsdoc";

// const options = {
//   definition: {
//     openapi: "3.0.0",
//     info: {
//       title: "Estores API",
//       version: "1.0.0",
//       description: "API documentation for the Estores e-commerce backend",
//     },
//     servers: [
//       {
//         url: process.env.BACKEND_URL || "https://api.estores.ng"|| "http://localhost:2023",
//         description: "Development server",
//       },
//     ],
//     components: {
//       securitySchemes: {
//         bearerAuth: {
//           type: "http",
//           scheme: "bearer",
//           bearerFormat: "JWT",
//         },
//       },
//     },
//     security: [{ bearerAuth: [] }],
//   },
//   // Glob pattern(s) pointing to files with your Swagger JSDoc comments
//   apis: ["../routes/*.js", "../rental/*.js", "./controllers/**/*.js", "../models/*.js", "../rental/routes/*.js"],
// };

// export const swaggerSpec = swaggerJsdoc(options);
































// config/swagger.js
import swaggerJsdoc from "swagger-jsdoc";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Estores API",
      version: "1.0.0",
      description: "API documentation for the Estores e-commerce backend",
    },
    servers: [
      {
        url: process.env.BACKEND_URL || "http://localhost:2023",
        description: process.env.BACKEND_URL ? "Production server" : "Development server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: [
    path.join(__dirname, "../routes/*.js"),
    path.join(__dirname, "../rental/**/*.js"),
    path.join(__dirname, "../controllers/**/*.js"),
    path.join(__dirname, "../models/*.js"),
  ],
};

export const swaggerSpec = swaggerJsdoc(options);