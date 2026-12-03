import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin, AlertCircle, LocateFixed } from 'lucide-react';
import { organizationsApi } from '../../api/organizations.api';
import { useOrg } from '../../context/OrgContext';
import { useToast } from '../../context/ToastContext';
import { useUserLocation } from '../../context/LocationContext';
import { extractErrorMessage } from '../../utils/errors';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';

export default function CreateEvent() {
  const navigate = useNavigate();
  const { activeOrgId } = useOrg();
  const { showToast } = useToast();
  const { requestBrowserLocation, locating } = useUserLocation();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [venue, setVenue] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handlePinCurrentLocation = async () => {
    const loc = await requestBrowserLocation();
    if (loc) {
      setLatitude(String(loc.lat));
      setLongitude(String(loc.lng));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title || !startsAt || !endsAt) {
      setError('Title, Start Date, and End Date are required');
      return;
    }

    const startDate = new Date(startsAt);
    const endDate = new Date(endsAt);

    if (endDate <= startDate) {
      setError('Event end date must be after the start date');
      return;
    }

    const hasLat = latitude.trim() !== '';
    const hasLng = longitude.trim() !== '';
    if (hasLat !== hasLng) {
      setError('Please provide both Latitude and Longitude, or leave both blank to auto-detect from city.');
      return;
    }

    let parsedLat;
    let parsedLng;
    if (hasLat && hasLng) {
      parsedLat = Number(latitude);
      parsedLng = Number(longitude);
      if (
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLng) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLng < -180 ||
        parsedLng > 180
      ) {
        setError('Coordinates must be valid Latitude (-90..90) and Longitude (-180..180).');
        return;
      }
    }

    try {
      setSubmitting(true);
      setError(null);

      const payload = {
        title,
        description,
        venue,
        startsAt: startDate.toISOString(),
        endsAt: endDate.toISOString()
      };
      if (hasLat && hasLng) {
        payload.latitude = parsedLat;
        payload.longitude = parsedLng;
      }

      const res = await organizationsApi.createEvent(activeOrgId, payload);

      const newEvent = res.data?.event;
      showToast('Draft event created! Add a ticket tier to publish.');
      if (newEvent?._id) {
        // Redirect to event management to configure ticket tiers
        navigate(`/organizer/events/${newEvent._id}`);
      } else {
        navigate('/organizer/events');
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create event'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        to="/organizer/events"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Events
      </Link>

      <div>
        <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#0369A1] dark:text-[#7DD3FC]">
          Step 1 of 2
        </span>
        <h1 className="text-2xl sm:text-3xl font-sans font-bold text-white mt-1">
          Create New Event
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Set up basic event details, then configure ticket tiers and publish.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <Card className="p-6 sm:p-8 border-white/10 bg-[#12151E]">
        <form onSubmit={handleSubmit} className="space-y-6">
          <Input
            label="Event Title"
            required
            placeholder="e.g. Sunburn Festival Goa"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div>
            <label className="block font-mono text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Description
            </label>
            <textarea
              rows={4}
              placeholder="Describe the lineup, schedule, and gate entry guidelines..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-[#090A0E] border border-white/15 rounded-xl p-3.5 text-sm text-white placeholder-slate-500 focus:border-[#0369A1] dark:focus:border-[#38BDF8] focus:ring-1 focus:ring-[#0369A1] dark:focus:ring-[#38BDF8]"
            />
          </div>

          <div className="space-y-3">
            <Input
              label="Venue / Location"
              placeholder="e.g. Jio World Garden, BKC, Mumbai"
              icon={MapPin}
              helperText="Include city name or pin exact GPS coordinates below for Nearby Events discovery."
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <Input
                  label="Latitude (Optional)"
                  type="number"
                  step="any"
                  placeholder="19.0654"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                />
              </div>
              <div className="sm:col-span-4">
                <Input
                  label="Longitude (Optional)"
                  type="number"
                  step="any"
                  placeholder="72.8677"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                />
              </div>
              <div className="sm:col-span-4">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  loading={locating}
                  onClick={handlePinCurrentLocation}
                  className="w-full rounded-xl text-xs"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>Pin My Location</span>
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Start Date & Time"
              type="datetime-local"
              required
              icon={Calendar}
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />

            <Input
              label="End Date & Time"
              type="datetime-local"
              required
              icon={Calendar}
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
          </div>

          <div className="border-t border-white/10 pt-5 flex items-center justify-end gap-3">
            <Link to="/organizer/events">
              <Button variant="outline" size="md">
                Cancel
              </Button>
            </Link>
            <Button
              type="submit"
              variant="sky"
              size="md"
              loading={submitting}
              className="rounded-xl px-6"
            >
              Continue to Ticket Tiers →
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
