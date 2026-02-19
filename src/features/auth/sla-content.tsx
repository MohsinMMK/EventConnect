export function SLAContent() {
  return (
    <div className="space-y-4 text-zinc-700">
      <h2 className="text-lg font-bold">EventConnect Vendor Service Level Agreement</h2>
      
      <section>
        <h3 className="font-semibold mb-2">1. Response Time Commitment</h3>
        <p>
          Vendors must respond to booking requests within 12 hours. Failure to respond within
          this timeframe will result in automatic expiration of the request and may affect your
          reliability score.
        </p>
      </section>

      <section>
        <h3 className="font-semibold mb-2">2. Acceptance and Cancellation Policy</h3>
        <p>
          Once a booking is accepted, vendors are committed to providing the service. Cancellations
          after acceptance will incur penalties:
        </p>
        <ul className="list-disc pl-5 mt-1 space-y-1">
          <li>More than 7 days before event: 15% of quoted price penalty</li>
          <li>Less than 7 days before event: 25% of quoted price penalty</li>
          <li>No-show: 50% of quoted price penalty + potential account suspension</li>
        </ul>
      </section>

      <section>
        <h3 className="font-semibold mb-2">3. Service Quality Standards</h3>
        <p>
          Vendors must deliver services as described in their profile and agreed upon in the booking.
          Customers may dispute bookings that do not meet the agreed-upon standards.
        </p>
      </section>

      <section>
        <h3 className="font-semibold mb-2">4. Communication Guidelines</h3>
        <p>
          All communication regarding bookings must occur through the EventConnect platform.
          Sharing personal contact information before a booking is confirmed is prohibited.
        </p>
      </section>

      <section>
        <h3 className="font-semibold mb-2">5. Payment and Payout Terms</h3>
        <p>
          Platform fee of 12% will be deducted from all bookings. Payouts are processed within
          2 business days after event completion, subject to any dispute resolution periods.
        </p>
      </section>

      <section>
        <h3 className="font-semibold mb-2">6. Review and Rating System</h3>
        <p>
          Vendors agree to participate in the review system. Reviews are revealed only after both
          parties submit their feedback to ensure unbiased ratings.
        </p>
      </section>

      <section>
        <h3 className="font-semibold mb-2">7. Account Suspension</h3>
        <p>
          EventConnect reserves the right to suspend vendor accounts for:
        </p>
        <ul className="list-disc pl-5 mt-1 space-y-1">
          <li>Repeated cancellations or no-shows</li>
          <li>Service quality complaints</li>
          <li>Attempting to circumvent platform fees</li>
          <li>Sharing false or misleading information</li>
          <li>Violation of any terms outlined in this agreement</li>
        </ul>
      </section>

      <section>
        <h3 className="font-semibold mb-2">8. Data Protection</h3>
        <p>
          Vendors agree to handle customer data responsibly and in accordance with applicable
          data protection laws. Customer information may not be used for marketing purposes
          without explicit consent.
        </p>
      </section>

      <section>
        <h3 className="font-semibold mb-2">9. Amendment and Updates</h3>
        <p>
          EventConnect may update this SLA from time to time. Vendors will be notified of
          significant changes and continued use of the platform constitutes acceptance of
          the updated terms.
        </p>
      </section>

      <p className="text-sm text-zinc-500 mt-4">
        By accepting this agreement, you acknowledge that you have read, understood, and agree
        to abide by all the terms and conditions outlined above.
      </p>
    </div>
  );
}
