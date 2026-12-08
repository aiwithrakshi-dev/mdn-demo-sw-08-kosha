/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { Button, Field, Input, Select } from '@/components/ui/core';
import { Dialog, DialogContent, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/overlays';
import { Seal } from '@/components/ui/domain';

export function KillSwitchDialog({ open, onOpenChange, canFreezeAll }: { open: boolean; onOpenChange: (v: boolean) => void; canFreezeAll: boolean }) {
  const [scope, setScope] = useState<'agent' | 'all'>('agent');
  const [agentId, setAgentId] = useState('');
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { push } = useToast();
  const qc = useQueryClient();
  const agents = useQuery({ queryKey: ['agents'], queryFn: () => api<{ items: Array<{ id: number; name: string; status: string }> }>('/agents'), enabled: open });

  const freeze = useMutation({
    mutationFn: async () => {
      if (scope === 'all') return api('/agents/freeze-all', { method: 'POST', body: { reason, password } });
      return api(`/agents/${agentId}/freeze`, { method: 'POST', body: { reason } });
    },
    onSuccess: () => {
      push(scope === 'all' ? 'All agents are frozen.' : 'The agent is frozen. New requests will be declined.');
      qc.invalidateQueries();
      onOpenChange(false);
      setConfirming(false);
      setReason('');
      setPassword('');
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'The freeze did not go through.'),
  });

  const activeAgents = agents.data?.items ?? [];
  const selected = activeAgents.find((a) => String(a.id) === agentId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Kill switch"
        description="Freeze one agent or every agent in this workspace. Frozen agents are declined immediately until an owner or finance admin unfreezes them."
        size="sm"
        footer={
          confirming ? (
            <>
              <Button
                onClick={() => {
                  setConfirming(false);
                  setError(null);
                }}
              >
                Back
              </Button>
              <Button variant="destructive" loading={freeze.isPending} onClick={() => freeze.mutate()}>
                Yes, freeze {scope === 'all' ? 'all agents' : selected?.name ?? 'this agent'}
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button
                variant="destructive"
                disabled={(scope === 'agent' && !agentId) || reason.trim().length < 3}
                onClick={() => {
                  setError(null);
                  setConfirming(true);
                }}
              >
                Continue
              </Button>
            </>
          )
        }
      >
        {confirming ? (
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <Seal word="Frozen" tone="declined" size={104} ring="KOSHA · KILL SWITCH · KOSHA · KILL SWITCH ·" />
            <p className="text-h3 text-ink">{scope === 'all' ? 'Freeze every agent?' : `Freeze ${selected?.name}?`}</p>
            <p className="max-w-[42ch] text-body-sm text-ink-2">
              {scope === 'all'
                ? `All ${activeAgents.filter((a) => a.status === 'active').length} active agents will be declined immediately. A step-up password check is required.`
                : 'Every new spend request from this agent will be declined until someone unfreezes it.'}
            </p>
            <p className="text-body-sm text-ink-2">Reason: “{reason}”</p>
            {error ? <p className="text-body-sm text-declined" role="alert">{error}</p> : null}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <Tabs value={scope} onValueChange={(v) => setScope(v as 'agent' | 'all')}>
              <TabsList>
                <TabsTrigger value="agent">One agent</TabsTrigger>
                {canFreezeAll ? <TabsTrigger value="all">All agents</TabsTrigger> : null}
              </TabsList>
              <TabsContent value="agent">
                <Field label="Agent" htmlFor="kill-agent" required>
                  <Select id="kill-agent" value={agentId} onChange={(e) => setAgentId(e.target.value)}>
                    <option value="">Choose an agent…</option>
                    {activeAgents.filter((a) => a.status === 'active').map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </Select>
                </Field>
              </TabsContent>
              {canFreezeAll ? (
                <TabsContent value="all">
                  <div className="rounded-md border border-declined/30 bg-declined/5 p-3">
                    <p className="flex items-center gap-2 text-body-sm font-semibold text-declined"><ShieldAlert className="h-4 w-4" /> This stops every agent in the workspace.</p>
                    <p className="mt-1 text-body-sm text-ink-2">Use it when something looks wrong and you need a moment to investigate. It asks for your password.</p>
                  </div>
                </TabsContent>
              ) : null}
            </Tabs>
            <Field label="Reason" htmlFor="kill-reason" required hint="Recorded in the audit log and shown to the team.">
              <Input id="kill-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Unexpected velocity burst on CloudOps" />
            </Field>
            {scope === 'all' ? (
              <Field label="Your password" htmlFor="kill-password" required hint="A step-up check valid for 10 minutes.">
                <Input id="kill-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              </Field>
            ) : null}
            {error ? <p className="text-body-sm text-declined" role="alert">{error}</p> : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
