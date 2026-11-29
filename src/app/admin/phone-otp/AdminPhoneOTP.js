"use client";

import React, { useState, useEffect, useRef } from "react";
import { FiSmartphone, FiCheckCircle, FiRefreshCw } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import { initializeApp, getApps } from "firebase/app";
import {
    getAuth,
    RecaptchaVerifier,
    signInWithPhoneNumber,
    setPersistence,
    inMemoryPersistence,
} from "firebase/auth";

const firebaseConfig = {
    apiKey: "AIzaSyD2rxhhLddBapGaU1z_sLzjgpP5ykvdBVI",
    authDomain: "learnix-otp.firebaseapp.com",
    projectId: "learnix-otp",
    appId: "1:380845659562:web:3d76382f8ec2617df607d3",
};

function getOTPAuth() {
    const app =
        getApps().find((app) => app.name === "learnix-otp") ||
        initializeApp(firebaseConfig, "learnix-otp");

    return getAuth(app);
}

export default function AdminPhoneOTP({
    label = "Phone Number",
    onVerified,
    required = false,
    disabled = false,
    onOTPSent,
}) {
    const [phone, setPhone] = useState("");
    const [otp, setOtp] = useState("");
    const [otpSent, setOtpSent] = useState(false);
    const [verified, setVerified] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [cooldown, setCooldown] = useState(0);

    const captchaRef = useRef(null);
    const verifierRef = useRef(null);
    const confirmationRef = useRef(null);
    const busyRef = useRef(false);

    useEffect(() => {
        if (cooldown <= 0) return;

        const timer = setTimeout(() => {
            setCooldown((prev) => prev - 1);
        }, 1000);

        return () => clearTimeout(timer);
    }, [cooldown]);

    useEffect(() => {
        return () => {
            verifierRef.current?.clear();
            verifierRef.current = null;
        };
    }, []);

    const resetCaptcha = () => {
        verifierRef.current?.clear();
        verifierRef.current = null;

        if (captchaRef.current) {
            captchaRef.current.innerHTML = "";
        }
    };

    const sendOTP = async () => {
        setError("");

        if (!/^[6-9]\d{9}$/.test(phone)) {
            setError("Enter a valid 10-digit mobile number.");
            return;
        }

        if (busyRef.current || disabled || verified || cooldown > 0)
            return;

        busyRef.current = true;
        setLoading(true);
        let reservationId = "";
        let reservationDate = "";
        let firebaseSent = false;

        try {
            const reservationResponse = await authFetch("/api/admin/phone-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "reserve", phoneNumber: `+91${phone}` }),
            });
            const reservationData = await reservationResponse.json().catch(() => ({}));
            if (!reservationResponse.ok) {
                throw new Error(reservationData.error || "Could not reserve a daily OTP send slot.");
            }
            reservationId = reservationData.reservationId;
            reservationDate = reservationData.date;
            if (!reservationId) throw new Error("Could not reserve a daily OTP send slot.");

            resetCaptcha();

            const auth = getOTPAuth();
            auth.languageCode = "en";

            await setPersistence(auth, inMemoryPersistence);

            verifierRef.current = new RecaptchaVerifier(
                auth,
                captchaRef.current,
                { size: "invisible" }
            );

            confirmationRef.current = await signInWithPhoneNumber(
                auth,
                `+91${phone}`,
                verifierRef.current
            );
            firebaseSent = true;

            setOtpSent(true);
            setOtp("");
            setCooldown(60);

            try {
                let commitResponse;
                let commitData = {};
                for (let attempt = 0; attempt < 3; attempt += 1) {
                    try {
                        commitResponse = await authFetch("/api/admin/phone-otp", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "commit", reservationId, date: reservationDate, phoneNumber: `+91${phone}` }),
                        });
                        commitData = await commitResponse.json().catch(() => ({}));
                        if (commitResponse.ok || commitResponse.status < 500 || attempt === 2) break;
                    } catch (commitError) {
                        if (attempt === 2) throw commitError;
                    }
                    await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
                }
                if (commitResponse.ok) onOTPSent?.(commitData);
                else setError("OTP was sent, but the daily counter could not be confirmed. Please contact an administrator before sending another OTP.");
            } catch (commitError) {
                console.error("Could not confirm OTP send:", commitError);
                setError("OTP was sent, but the daily counter could not be confirmed. Please contact an administrator before sending another OTP.");
            }
        } catch (err) {
            console.error(err);
            if (reservationId && !firebaseSent) {
                try {
                    await authFetch("/api/admin/phone-otp", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "release", reservationId, date: reservationDate }),
                    });
                } catch (releaseError) {
                    console.error("Could not release OTP send reservation:", releaseError);
                }
            }
            setError(err.code ? `${err.code}: ${err.message}` : err.message || "Could not send OTP.");
        } finally {
            resetCaptcha();
            busyRef.current = false;
            setLoading(false);
        }
    };

    const verifyOTP = async () => {
        setError("");

        if (!/^\d{6}$/.test(otp)) {
            setError("Enter a valid 6-digit OTP.");
            return;
        }

        if (!confirmationRef.current) {
            setError("Please request an OTP first.");
            return;
        }

        if (busyRef.current || disabled || verified) return;

        busyRef.current = true;
        setLoading(true);

        try {
            const result =
                await confirmationRef.current.confirm(otp);

            const idToken = await result.user.getIdToken();

            await onVerified?.({
                phoneNumber: result.user.phoneNumber,
                uid: result.user.uid,
                idToken,
            });

            setVerified(true);
        } catch (err) {
            console.error(err);
            setError(`${err.code || "Error"}: ${err.message}`);
        } finally {
            busyRef.current = false;
            setLoading(false);
        }
    };

    const changeNumber = () => {
        confirmationRef.current = null;
        setOtpSent(false);
        setOtp("");
        setError("");
    };

    const buttonStyle = (isDisabled) => ({
        ...styles.button,
        opacity: isDisabled ? 0.5 : 1,
        cursor: isDisabled ? "not-allowed" : "pointer",
    });

    const sendDisabled =
        disabled ||
        loading ||
        verified ||
        cooldown > 0 ||
        phone.length !== 10;

    const verifyDisabled =
        disabled || loading || otp.length !== 6;

    return (
        <div className="phone-otp-container" style={styles.container}>
            {label && (
                <label style={styles.label}>
                    {label}
                    {required && (
                        <span style={styles.required}> *</span>
                    )}
                </label>
            )}

            <div className="phone-otp-row" style={styles.row}>
                <div className="phone-otp-phone-wrapper" style={styles.phoneWrapper}>
                    <FiSmartphone size={17} color="#64748b" />

                    <span style={styles.countryCode}>+91</span>

                    <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        aria-label="Mobile number"
                        placeholder="Enter mobile number"
                        maxLength={10}
                        value={phone}
                        disabled={disabled || otpSent || loading || verified}
                        onChange={(e) =>
                            setPhone(
                                e.target.value.replace(/\D/g, "")
                            )
                        }
                        style={styles.phoneInput}
                    />
                </div>

                <button
                    type="button"
                    onClick={sendOTP}
                    disabled={sendDisabled}
                    style={buttonStyle(sendDisabled)}
                >
                    {verified ? (
                        <FiCheckCircle size={18} />
                    ) : loading ? (
                        "Please wait..."
                    ) : cooldown > 0 ? (
                        `${cooldown}s`
                    ) : otpSent ? (
                        <>
                            <FiRefreshCw size={14} />
                            Resend
                        </>
                    ) : (
                        "Send OTP"
                    )}
                </button>
            </div>

            {otpSent && !verified && (
                <>
                    <div style={styles.info}>
                        OTP sent to +91 {phone}

                        <button
                            type="button"
                            onClick={changeNumber}
                            disabled={loading || disabled}
                            style={styles.linkButton}
                        >
                            Change number
                        </button>
                    </div>

                    <div className="phone-otp-row" style={styles.row}>
                        <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            aria-label="Verification code"
                            placeholder="Enter 6-digit OTP"
                            maxLength={6}
                            value={otp}
                            disabled={disabled || loading}
                            onChange={(e) =>
                                setOtp(
                                    e.target.value.replace(/\D/g, "")
                                )
                            }
                            style={styles.otpInput}
                        />

                        <button
                            type="button"
                            onClick={verifyOTP}
                            disabled={verifyDisabled}
                            style={buttonStyle(verifyDisabled)}
                        >
                            Verify OTP
                        </button>
                    </div>
                </>
            )}

            {verified && (
                <div style={styles.success} role="status">
                    <FiCheckCircle size={18} />
                    Phone number verified successfully
                </div>
            )}

            {error && (
                <div style={styles.error} role="alert">
                    {error}
                </div>
            )}

            <div ref={captchaRef} />
        </div>
    );
}

const styles = {
    container: {
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        width: "100%",
        fontFamily: "inherit",
    },

    label: {
        fontSize: "14px",
        fontWeight: 600,
        color: "#111827",
    },

    required: {
        color: "#dc2626",
    },

    row: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        width: "100%",
    },

    phoneWrapper: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        flex: 1,
        minWidth: 0,
        padding: "12px",
        border: "1px solid #d1d5db",
        borderRadius: "10px",
        background: "#ffffff",
        boxSizing: "border-box",
    },

    countryCode: {
        fontSize: "14px",
        fontWeight: 500,
        color: "#111827",
        paddingRight: "10px",
        borderRight: "1px solid #d1d5db",
        whiteSpace: "nowrap",
    },

    phoneInput: {
        width: "100%",
        minWidth: 0,
        border: "none",
        background: "transparent",
        color: "#111827",
        fontSize: "14px",
        fontFamily: "inherit",
    },

    otpInput: {
        flex: 1,
        width: "100%",
        minWidth: 0,
        padding: "12px",
        border: "1px solid #d1d5db",
        borderRadius: "10px",
        background: "#ffffff",
        color: "#111827",
        fontSize: "14px",
        letterSpacing: "2px",
        boxSizing: "border-box",
    },

    button: {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "6px",
        padding: "13px 18px",
        border: "none",
        borderRadius: "10px",
        background: "#0284c7",
        color: "#ffffff",
        fontSize: "13px",
        fontWeight: 600,
        fontFamily: "inherit",
        whiteSpace: "nowrap",
        transition: "opacity 0.2s",
    },

    success: {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        padding: "12px",
        borderRadius: "8px",
        background: "#f0fdf4",
        color: "#16a34a",
        fontSize: "13px",
        fontWeight: 500,
    },

    error: {
        padding: "10px",
        borderRadius: "8px",
        background: "#fef2f2",
        color: "#dc2626",
        fontSize: "13px",
        overflowWrap: "anywhere",
    },

    info: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "6px",
        fontSize: "12px",
        color: "#64748b",
    },

    linkButton: {
        border: "none",
        background: "transparent",
        color: "#0284c7",
        fontSize: "12px",
        cursor: "pointer",
        fontWeight: 500,
    },
};
