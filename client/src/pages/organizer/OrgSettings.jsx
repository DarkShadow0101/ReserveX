import React, { useState, useEffect } from 'react';
import { CheckCircle2, Edit2 } from 'lucide-react';
import { useOrg } from '../../context/OrgContext';
import { useToast } from '../../context/ToastContext';
import { organizationsApi } from '../../api/organizations.api';
import { formatEventDate } from '../../utils/date';
import { extractErrorMessage } from '../../utils/errors';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';

export default function OrgSettings() {
  const { activeOrg, activeOrgId, userRole, isOwner, refreshOrganizations } = useOrg();
  const { showToast } = useToast();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (activeOrg) {
      setName(activeOrg.name || '');
      setDescription(activeOrg.description || '');
      setEditing(false);
      setError(null);
    }
  }, [activeOrg]);

  if (!activeOrg) {
    return (
      <div className="p-8 text-center text-slate-400">
        No active organization selected.
      </div>
    );
  }

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      await organizationsApi.updateOrganization(activeOrgId, { name, description });
      await refreshOrganizations();
      setEditing(false);
      showToast('Organization settings updated');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update organization settings'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-sans font-bold tracking-tight text-white">
            Organization Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Profile, identifiers, and tenant boundaries for {activeOrg.name}.
          </p>
        </div>

        {isOwner && !editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)} className="text-xs">
            <Edit2 className="w-3.5 h-3.5 mr-1.5" /> Edit Settings
          </Button>
        )}
      </div>

      {error && (
        <div className="p-3.5 bg-rose-500/15 border border-rose-400/35 rounded-xl text-xs text-rose-200">
          {error}
        </div>
      )}

      <Card className="p-6 sm:p-8 border-white/10 bg-[#12151E] space-y-6">
        <div className="flex items-start justify-between border-b border-white/10 pb-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-[#FEF3C7] dark:bg-[#FBBF24]/15 border border-[#B45309]/20 text-[#B45309] dark:text-[#FDE047] flex items-center justify-center font-mono font-bold text-xl">
              {activeOrg.name ? activeOrg.name[0].toUpperCase() : 'O'}
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">{activeOrg.name}</h2>
              <p className="text-xs text-slate-400 font-mono mt-0.5">Slug: {activeOrg.slug}</p>
            </div>
          </div>

          <Badge variant={activeOrg.isActive ? 'published' : 'neutral'} dot={true}>
            {activeOrg.isActive ? 'Active' : 'Suspended'}
          </Badge>
        </div>

        {editing ? (
          <form onSubmit={handleSave} className="space-y-4">
            <Input
              label="Organization Name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <div>
              <label className="block font-mono text-[11px] font-semibold uppercase text-slate-300 mb-1.5">
                Description
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-[#090A0E] border border-white/15 rounded-xl p-3 text-xs text-white focus:border-[#B45309] dark:focus:border-[#FDE047]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" disabled={saving} onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="ink" size="sm" loading={saving} className="rounded-xl">
                Save Changes
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
              <div>
                <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Your Role</span>
                <p className="mt-1 font-mono font-bold text-[#B45309] dark:text-[#FDE047] uppercase text-sm">
                  {userRole}
                </p>
              </div>

              <div>
                <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Organization ID</span>
                <p className="mt-1 font-mono text-slate-200 select-all">
                  {activeOrg._id}
                </p>
              </div>

              <div>
                <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Created On</span>
                <p className="mt-1 font-mono font-semibold text-slate-200">
                  {formatEventDate(activeOrg.createdAt, 'dd MMMM yyyy')}
                </p>
              </div>

              <div>
                <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Owner Count</span>
                <p className="mt-1 font-mono font-semibold text-slate-200">
                  {activeOrg.ownerCount || 1} Registered Owner(s)
                </p>
              </div>
            </div>

            <div>
              <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Description</span>
              <p className="mt-1.5 text-xs text-slate-300 leading-relaxed bg-[#090A0E] p-4 rounded-xl border border-white/10">
                {activeOrg.description || 'No description added yet for this organization.'}
              </p>
            </div>
          </>
        )}

        <div className="pt-4 border-t border-white/10 flex items-center gap-2 text-xs text-[#10B981] font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Tenant isolation enforced across all database queries and permissions.</span>
        </div>
      </Card>
    </div>
  );
}
