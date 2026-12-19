
import { get, patch, post } from "./api";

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

export function resendOtp(email) {
  return post("/auth/resend-otp", { email });
}

export function verifyOtp(email, otp) {
  return post("/auth/verify-otp", { email, otp });
}

export async function demoLogin() {
  try {
    return await post("/auth/demo-login", {});
  } catch {
    // Backend unreachable/unset: labelled local demo session so recruiters
    // can still explore. Stored in localStorage by AuthContext.login().
    return {
      status: "success",
      demo: true,
      user: {
        name: "Demo User (demo mode)",
        email: "demo@example.com",
        role: "citizen",
        demo: true,
      },
    };
  }
}

export function forgotPassword(email) {
  return post("/auth/forgot-password", { email });
}

export function resetPassword(email, otp, newPassword) {
  return post("/auth/reset-password", { email, otp, new_password: newPassword });
}

export function getMyProfile() { return get("/auth/me"); }
export function updateMyProfile(data) { return patch("/auth/me", data); }

export function getSmsOtpStatus() { return get("/auth/sms-otp/status"); }
export function requestSmsOtp(phone) { return post("/auth/sms-otp/request", { phone }); }
export function verifySmsOtp(otp) { return post("/auth/sms-otp/verify", { otp }); }
