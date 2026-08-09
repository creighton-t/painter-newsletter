-- Send pipeline: pre-rendered campaign HTML + atomic queue claiming.

alter table campaigns add column if not exists rendered_html text;

-- Claim a batch of queued sends for one campaign, atomically:
--  * rows whose subscriber is no longer active are marked 'failed'
--    (suppression enforced in the query, never in the UI)
--  * up to p_limit active rows flip queued -> sent and are returned with
--    the recipient email and unsubscribe token
-- 'for update skip locked' makes concurrent cron runs safe: a row is
-- claimed exactly once, so a crashed or overlapping run never double-sends.
create or replace function claim_queued_sends(p_campaign_id uuid, p_limit int)
returns table (send_id uuid, email text, unsub_token uuid)
language plpgsql
as $$
begin
  update sends s
  set status = 'failed', updated_at = now()
  from subscribers sub
  where s.subscriber_id = sub.id
    and s.campaign_id = p_campaign_id
    and s.status = 'queued'
    and sub.status <> 'active';

  return query
  update sends s
  set status = 'sent', updated_at = now()
  from subscribers sub
  where s.id in (
      select s2.id
      from sends s2
      join subscribers sub2 on sub2.id = s2.subscriber_id
      where s2.campaign_id = p_campaign_id
        and s2.status = 'queued'
        and sub2.status = 'active'
      order by s2.id
      limit p_limit
      for update of s2 skip locked
    )
    and sub.id = s.subscriber_id
  returning s.id, sub.email, sub.unsub_token;
end;
$$;
