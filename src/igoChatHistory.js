const pageSize = 20;
const fields = 'id,title,updated_at';
const scope = (query, owner, partner) => query.eq('owner_id', owner).eq('partner_id', partner);

export async function listChatHistory(client, owner, partner, offset = 0) {
  const { data, error } = await scope(client.from('igo_customer_chats').select(fields), owner, partner)
    .order('updated_at', { ascending: false }).order('id', { ascending: false }).range(offset, offset + pageSize);
  if (error) throw error;
  return { chats: data.slice(0, pageSize), more: data.length > pageSize, next: offset + pageSize };
}

export async function openChatHistory(client, owner, partner, id) {
  const { data, error } = await scope(client.from('igo_customer_chats').select(fields + ',messages'), owner, partner)
    .eq('id', id).single();
  if (error) throw error;
  return data;
}

export async function deleteChatHistory(client, owner, partner, id) {
  const { data, error } = await scope(client.from('igo_customer_chats').delete(), owner, partner)
    .eq('id', id).select('id').maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function appendChatTurn(client, owner, partner, id, question, reply) {
  const { data, error } = await client.rpc('append_igo_customer_chat_turn', {
    p_owner: owner, p_partner: partner, p_chat: id, p_question: question, p_reply: reply,
  });
  if (error) throw error;
  return data;
}

export function restoredChatMessages(value) {
  return (Array.isArray(value) ? value : []).filter(message =>
    message && ['user', 'assistant'].includes(message.role) &&
    typeof message.content === 'string' && message.content.trim() && message.content.length <= 2400
  ).slice(0, 200).map(({ role, content }) => ({ role, content }));
}
