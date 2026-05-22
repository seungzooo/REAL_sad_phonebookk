'use client';

import { useState, useEffect, FormEvent } from 'react';

interface ContactPlain {
  id: string;
  name: string;
  phone: string;
  memo?: string;
}

export default function Home() {
  const [contacts, setContacts] = useState<ContactPlain[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [memo, setMemo] = useState('');
  const [search, setSearch] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editMemo, setEditMemo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchContacts();
  }, []);

  async function fetchContacts() {
    const res = await fetch('/api/contacts');
    if (!res.ok) return;
    const data = (await res.json()) as ContactPlain[];
    setContacts(data);
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!name.trim() || !phone.trim()) {
      setError('이름과 전화번호를 모두 입력해주세요.');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), phone: phone.trim(), memo: memo.trim() }),
    });
    if (res.ok) {
      setName('');
      setPhone('');
      setMemo('');
      await fetchContacts();
    } else {
      const d = await res.json();
      setError(d.error ?? '추가 실패');
    }
    setLoading(false);
  }

  function startEdit(contact: ContactPlain) {
    setEditId(contact.id);
    setEditName(contact.name);
    setEditPhone(contact.phone);
    setEditMemo(contact.memo ?? '');
  }

  function cancelEdit() {
    setEditId(null);
  }

  async function handleUpdate(id: string) {
    if (!editName.trim() || !editPhone.trim()) return;
    const res = await fetch(`/api/contacts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editName.trim(), phone: editPhone.trim(), memo: editMemo.trim() }),
    });
    if (res.ok) {
      setEditId(null);
      await fetchContacts();
    }
  }

  function startDelete(id: string) {
    setDeleteId(id);
  }

  function cancelDelete() {
    setDeleteId(null);
  }

  async function confirmDelete() {
    if (!deleteId) return;
    await fetch(`/api/contacts/${deleteId}`, { method: 'DELETE' });
    setDeleteId(null);
    await fetchContacts();
  }

  const filtered = contacts.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search),
  );

  return (
    <div className="container">
      <h1>전화번호부</h1>

      <div className="form-card">
        <h2>새 연락처 추가</h2>
        <form onSubmit={handleAdd}>
          <div className="form-row">
            <input
              type="text"
              placeholder="이름"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              type="tel"
              placeholder="전화번호"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <input
              type="text"
              placeholder="메모 (선택)"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? '저장 중…' : '추가'}
            </button>
          </div>
          {error && <p className="error-msg">{error}</p>}
        </form>
      </div>

      <div className="search-wrapper">
        <input
          type="text"
          placeholder="이름 또는 전화번호로 검색..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="contact-list">
        {filtered.length === 0 && (
          <p className="empty">
            {search ? '검색 결과가 없습니다.' : '등록된 연락처가 없습니다.'}
          </p>
        )}

        {filtered.map((contact) => (
          <div key={contact.id} className="contact-card">
            <div className="contact-info">
              <div className="contact-name">{contact.name}</div>
              <div className="contact-phone">{contact.phone}</div>
              {contact.memo && <div className="contact-memo">{contact.memo}</div>}
            </div>
            <div className="contact-actions">
              <button className="btn btn-warning" onClick={() => startEdit(contact)}>
                수정
              </button>
              <button className="btn btn-danger" onClick={() => startDelete(contact.id)}>
                삭제
              </button>
            </div>
          </div>
        ))}
      </div>

      {editId && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">연락처 수정</div>
            <div className="modal-body">
              <div className="modal-form-col">
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="이름"
                />
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="전화번호"
                />
                <input
                  type="text"
                  value={editMemo}
                  onChange={(e) => setEditMemo(e.target.value)}
                  placeholder="메모 (선택)"
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={cancelEdit}>취소</button>
              <button className="btn btn-primary" onClick={() => handleUpdate(editId!)}>저장</button>
            </div>
          </div>
        </div>
      )}

      {deleteId && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">연락처 삭제</div>
            <div className="modal-body">
              <p>정말 이 연락처를 삭제할까요?</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={cancelDelete}>취소</button>
              <button className="btn btn-danger" onClick={confirmDelete}>삭제</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
