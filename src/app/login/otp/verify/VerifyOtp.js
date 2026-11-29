"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import axios from "axios";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  KeyRoundIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  SparklesIcon,
} from "@animateicons/react/lucide";
import { FiCheckCircle, FiAlertCircle, FiRefreshCw } from "react-icons/fi";
import { getAuthRequestHeaders, verifyTokenAndSyncAuth } from "@/lib/clientAuth";
import "../../styles/Otp.css";

export default function VerifyOtp() {
  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(30);
  const [isSuccess, setIsSuccess] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";

  const keyIconRef = useRef(null);
  const shieldBtnRef = useRef(null);

  useEffect(() => {
    if (!email) {
      router.push("/login/otp");
    }
  }, [email, router]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((current) => Math.max(0, current - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const saveAuthAndRedirect = useCallback(
    (data) => {
      if (typeof window !== "undefined") {
        if (data.token) {
          localStorage.setItem("token", data.token);
        }
      }

      verifyTokenAndSyncAuth({ redirectOnFailure: false }).finally(() => {
        setTimeout(() => {
          router.push("/workspace");
        }, 1200);
      });
    },
    [router]
  );

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage("");

    try {
      const res = await axios.post("/api/auth/otp/verify", {
        email,
        otp: otp.trim(),
      }, { headers: getAuthRequestHeaders() });
      setMessage(res.data.message || "Logged in successfully.");
      setIsSuccess(true);
      saveAuthAndRedirect(res.data);
    } catch (err) {
      setMessage(err.response?.data?.error || "Invalid OTP code.");
      setIsSuccess(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (isLoading || isResending || resendCooldown > 0) return;
    setIsResending(true);
    setMessage("");

    try {
      const res = await axios.post("/api/auth/otp/send", { email });
      setOtp("");
      setMessage(res.data.message || "A new OTP has been sent to your email.");
      setIsSuccess(true);
      setResendCooldown(30);
    } catch (err) {
      setMessage(err.response?.data?.error || "Failed to resend OTP.");
      setIsSuccess(false);
    } finally {
      setIsResending(false);
    }
  };

  if (!email) return null;

  return (
    <div className="otp-root">
      <div className="otp-ambient-bg" aria-hidden="true">
        <div className="otp-ambient-blob otp-ambient-blob--blue" />
        <div className="otp-ambient-blob otp-ambient-blob--amber" />
      </div>

      <div className="otp-card">
        <div className="otp-header">
          <span className="otp-apple-badge">
            <SparklesIcon size={13} className="otp-badge-icon" />
            <span>EMAIL OTP VERIFICATION</span>
          </span>
          <h1 className="otp-title">Verify OTP</h1>
          <p className="otp-subtitle">
            Enter the 6-digit OTP sent to <strong>{email}</strong>
          </p>
        </div>

        <div className="otp-delivery-notice" role="note">
          <FiAlertCircle aria-hidden="true" size={17} />
          <p><strong>Didn’t receive the OTP?</strong> Check the Spam or Junk folder in your email app. It may take a minute to arrive.</p>
        </div>

        <form onSubmit={handleVerifyOtp} className="otp-form">
          <div
            className="otp-input-wrap"
            onMouseEnter={() => keyIconRef.current?.startAnimation?.()}
            onMouseLeave={() => keyIconRef.current?.stopAnimation?.()}
          >
            <div className="otp-input-icon-box">
              <KeyRoundIcon ref={keyIconRef} size={18} />
            </div>
            <input
              type="text"
              placeholder="Enter 6-digit OTP"
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
              }
              onFocus={() => keyIconRef.current?.startAnimation?.()}
              required
              className="otp-input otp-input--code"
              disabled={isLoading || isResending}
              maxLength={6}
              autoFocus
            />
          </div>

          <button
            type="submit"
            className="otp-btn-primary"
            disabled={isLoading || isResending || otp.length !== 6}
            onMouseEnter={() => shieldBtnRef.current?.startAnimation?.()}
            onMouseLeave={() => shieldBtnRef.current?.stopAnimation?.()}
          >
            <ShieldCheckIcon ref={shieldBtnRef} size={18} />
            <span>{isLoading ? "Verifying OTP…" : "Verify & Sign In"}</span>
            <ArrowRightIcon size={16} className="otp-btn-arrow" />
          </button>
        </form>

        <div className="otp-secondary-actions">
          <button
            type="button"
            className="otp-resend-btn"
            onClick={handleResendOtp}
            disabled={isLoading || isResending || resendCooldown > 0}
          >
            <FiRefreshCw aria-hidden="true" className={isResending ? "otp-resend-spin" : ""} />
            <span>{isResending ? "Sending OTP…" : resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : "Resend OTP"}</span>
          </button>
          <Link href="/login/otp" className="otp-change-email-link">
            <ArrowLeftIcon size={15} aria-hidden="true" />
            <span>Change email</span>
          </Link>
        </div>

        {message && (
          <div
            className={`otp-message ${
              isSuccess ? "otp-message--ok" : "otp-message--err"
            }`}
          >
            {isSuccess ? <FiCheckCircle /> : <FiAlertCircle />}
            <span>{message}</span>
          </div>
        )}

      </div>
    </div>
  );
}
