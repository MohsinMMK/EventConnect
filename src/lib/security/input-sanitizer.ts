// HTML escape function to prevent XSS
export function escapeHtml(input: string): string {
  const htmlEscapes: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#x27;",
    "/": "&#x2F;",
  };

  return input.replace(/[&<>"'/]/g, (char) => htmlEscapes[char]);
}

// Remove potential SQL injection patterns
export function sanitizeSqlInput(input: string): string {
  // This is a basic sanitizer - actual protection should use parameterized queries
  const dangerousPatterns = [
    /;/g,
    /--/g,
    /\/\*/g,
    /\*\//g,
    /xp_/gi,
    /sp_/gi,
    /exec\s*\(/gi,
    /union\s+select/gi,
    /insert\s+into/gi,
    /delete\s+from/gi,
    /drop\s+table/gi,
  ];

  let sanitized = input;
  for (const pattern of dangerousPatterns) {
    sanitized = sanitized.replace(pattern, "");
  }

  return sanitized.trim();
}

// Validate and sanitize email
export function sanitizeEmail(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  
  if (!emailRegex.test(trimmed)) {
    throw new Error("Invalid email format");
  }

  return trimmed;
}

// Validate and sanitize phone number (Indian format)
export function sanitizePhone(phone: string): string {
  // Remove all non-numeric characters
  const digitsOnly = phone.replace(/\D/g, "");
  
  // Check for valid Indian phone number (10 digits, optionally with country code)
  const phoneRegex = /^(\+91|91)?[6-9]\d{9}$/;
  
  if (!phoneRegex.test(digitsOnly)) {
    throw new Error("Invalid phone number format");
  }

  // Normalize to +91 format
  if (digitsOnly.length === 10) {
    return `+91-${digitsOnly}`;
  }
  
  // Already has country code
  return `+91-${digitsOnly.slice(-10)}`;
}

// Sanitize general text input
export function sanitizeText(input: string, options: {
  maxLength?: number;
  allowHtml?: boolean;
} = {}): string {
  const { maxLength = 1000, allowHtml = false } = options;

  let sanitized = input.trim();

  if (sanitized.length > maxLength) {
    sanitized = sanitized.slice(0, maxLength);
  }

  if (!allowHtml) {
    sanitized = escapeHtml(sanitized);
  }

  return sanitized;
}

// Validate UUID format
export function isValidUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

// Validate booking ID format (custom format)
export function isValidBookingId(id: string): boolean {
  // Format: booking-{timestamp}-{index}
  const bookingIdRegex = /^booking-[a-zA-Z0-9-_]+$/;
  return bookingIdRegex.test(id) && id.length >= 10;
}

// Validate event ID format
export function isValidEventId(id: string): boolean {
  // Format: evt-{year}-{number}
  const eventIdRegex = /^evt-\d{4}-\d+$/;
  return eventIdRegex.test(id);
}

// Sanitize search query
export function sanitizeSearchQuery(query: string): string {
  // Remove special characters that could be used for injection
  return query
    .trim()
    .replace(/[<>'"]/g, "")
    .slice(0, 100); // Max 100 chars
}

// Check for potential NoSQL injection
export function checkNoSQLInjection(input: Record<string, unknown>): boolean {
  const dangerousKeys = ["$where", "$gt", "$lt", "$gte", "$lte", "$ne", "$regex", "$options"];
  const jsonString = JSON.stringify(input);
  
  for (const key of dangerousKeys) {
    if (jsonString.includes(key)) {
      return true;
    }
  }
  
  return false;
}

// Comprehensive input validator
export function validateInput<T>(
  input: unknown,
  validator: (data: unknown) => { success: boolean; data?: T; error?: string }
): { success: boolean; data?: T; error?: string } {
  // Check for NoSQL injection if input is object
  if (typeof input === "object" && input !== null) {
    if (checkNoSQLInjection(input as Record<string, unknown>)) {
      return {
        success: false,
        error: "Invalid input: potential injection detected",
      };
    }
  }

  return validator(input);
}
