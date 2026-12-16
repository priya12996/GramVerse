
import { post } from "./api";

export function loginUser(email, password) {
  return post("/auth/login", {
    email,
    password,
  });
}

export function registerUser(name, email, password, role = "citizen") {
  return post("/auth/register", {
    name,
    email,
    password,
    role,
  });
}

export function verifyOtp(email, otp) {
  return post("/auth/verify-otp", { email, otp });
}

export function demoLogin() {
  return post("/auth/demo-login", {});
}
