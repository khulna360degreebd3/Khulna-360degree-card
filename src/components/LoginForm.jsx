"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (!res || res.error || !res.ok) {
        if (res?.error === "CredentialsSignin") {
          setErrorMsg("ইমেইল বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।");
        } else {
          setErrorMsg(
            `লগইন সার্ভার কনফিগারেশনে সমস্যা হয়েছে (${res?.error || "Unknown"})।`
          );
        }
        setSubmitting(false);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setErrorMsg("সার্ভারের সাথে সংযোগ করা যায়নি।");
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo-box">
          <img
            src="/assets/sidebar-logo.png?v=3"
            alt="KHULNA 360degree"
            className="login-logo-img"
          />
        </div>

        <div className="login-header">
          <h1>অ্যাডমিন লগইন</h1>
          <p>খুলনা ৩৬০ ডিগ্রি ফটো কার্ড স্টুডিও</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="field-group">
            <label className="field-label" htmlFor="loginEmail">
              ইমেইল এড্রেস (Username)
            </label>
            <input
              id="loginEmail"
              type="email"
              className="text-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@gmail.com"
              autoComplete="username"
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="loginPassword">
              পাসওয়ার্ড (Password)
            </label>
            <div className="password-wrap">
              <input
                id="loginPassword"
                type={showPassword ? "text" : "password"}
                className="text-input password-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}
              >
                {showPassword ? "লুকান" : "দেখুন"}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="login-error" role="alert">
              {errorMsg}
            </div>
          )}

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? "লগইন হচ্ছে..." : "লগইন করুন"}
          </button>
        </form>
      </div>
    </div>
  );
}
