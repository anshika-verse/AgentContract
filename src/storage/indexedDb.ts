import type {
  AgentEventRecord,
  AgreementSnapshotRecord,
  ProposalRecord,
  RfpSession,
  VerificationCheckRecord,
} from "../types/domain";

const DB_NAME = "agentcontract_db";
const DB_VERSION = 1;

export const STORES = {
  rfpSessions: "rfpSessions",
  providerReferences: "providerReferences",
  proposals: "proposals",
  verificationChecks: "verificationChecks",
  agentEvents: "agentEvents",
  agreementSnapshots: "agreementSnapshots",
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORES.rfpSessions)) {
        const store = db.createObjectStore(STORES.rfpSessions, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.providerReferences)) {
        const store = db.createObjectStore(STORES.providerReferences, {
          keyPath: "networkUrl",
        });
        store.createIndex("origin", "origin", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.proposals)) {
        const store = db.createObjectStore(STORES.proposals, { keyPath: "id" });
        store.createIndex("rfpSessionId", "rfpSessionId", { unique: false });
        store.createIndex("providerNetworkUrl", "providerNetworkUrl", {
          unique: false,
        });
        store.createIndex("receivedAt", "receivedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.verificationChecks)) {
        const store = db.createObjectStore(STORES.verificationChecks, {
          keyPath: "id",
        });
        store.createIndex("proposalId", "proposalId", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.agentEvents)) {
        const store = db.createObjectStore(STORES.agentEvents, { keyPath: "id" });
        store.createIndex("sessionId", "sessionId", { unique: false });
        store.createIndex("timestamp", "timestamp", { unique: false });
        store.createIndex("eventType", "eventType", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.agreementSnapshots)) {
        const store = db.createObjectStore(STORES.agreementSnapshots, {
          keyPath: "id",
        });
        store.createIndex("proposalId", "proposalId", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Could not open IndexedDB."));
    };
  });

  return dbPromise;
}

function waitForTx(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed."));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted."));
  });
}

function readAllFromStore<T>(storeName: string): Promise<T[]> {
  return openDatabase().then(
    (db) =>
      new Promise<T[]>((resolve, reject) => {
        const tx = db.transaction(storeName, "readonly");
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve((req.result as T[]) ?? []);
        req.onerror = () =>
          reject(req.error ?? new Error(`Failed reading ${storeName}.`));
      }),
  );
}

export async function listRfpSessions(): Promise<RfpSession[]> {
  const rows = await readAllFromStore<RfpSession>(STORES.rfpSessions);
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function putRfpSession(session: RfpSession): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.rfpSessions, "readwrite");
  tx.objectStore(STORES.rfpSessions).put(session);
  await waitForTx(tx);
}

export async function deleteRfpSession(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.rfpSessions, "readwrite");
  tx.objectStore(STORES.rfpSessions).delete(id);
  await waitForTx(tx);
}

export async function listAgentEvents(): Promise<AgentEventRecord[]> {
  const rows = await readAllFromStore<AgentEventRecord>(STORES.agentEvents);
  return rows.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function appendAgentEvent(event: AgentEventRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.agentEvents, "readwrite");
  tx.objectStore(STORES.agentEvents).put(event);
  await waitForTx(tx);
}

export async function listProposals(): Promise<ProposalRecord[]> {
  const rows = await readAllFromStore<ProposalRecord>(STORES.proposals);
  return rows.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

export async function putProposal(record: ProposalRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.proposals, "readwrite");
  tx.objectStore(STORES.proposals).put(record);
  await waitForTx(tx);
}

export async function deleteProposalAndChecks(proposalId: string): Promise<void> {
  const db = await openDatabase();
  const existingChecks = await readAllFromStore<VerificationCheckRecord>(
    STORES.verificationChecks,
  );
  const tx = db.transaction(
    [STORES.proposals, STORES.verificationChecks],
    "readwrite",
  );
  tx.objectStore(STORES.proposals).delete(proposalId);
  const checkStore = tx.objectStore(STORES.verificationChecks);
  for (const check of existingChecks) {
    if (check.proposalId === proposalId) {
      checkStore.delete(check.id);
    }
  }
  await waitForTx(tx);
}

export async function putVerificationChecks(
  records: VerificationCheckRecord[],
): Promise<void> {
  if (records.length === 0) return;
  const db = await openDatabase();
  const tx = db.transaction(STORES.verificationChecks, "readwrite");
  const store = tx.objectStore(STORES.verificationChecks);
  for (const record of records) {
    store.put(record);
  }
  await waitForTx(tx);
}

export async function clearProposalsAndChecks(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.proposals, STORES.verificationChecks],
    "readwrite",
  );
  tx.objectStore(STORES.proposals).clear();
  tx.objectStore(STORES.verificationChecks).clear();
  await waitForTx(tx);
}

export async function listAgreementSnapshots(): Promise<AgreementSnapshotRecord[]> {
  const rows = await readAllFromStore<AgreementSnapshotRecord>(
    STORES.agreementSnapshots,
  );
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function putAgreementSnapshot(
  record: AgreementSnapshotRecord,
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.agreementSnapshots, "readwrite");
  tx.objectStore(STORES.agreementSnapshots).put(record);
  await waitForTx(tx);
}

export async function deleteAgreementSnapshot(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.agreementSnapshots, "readwrite");
  tx.objectStore(STORES.agreementSnapshots).delete(id);
  await waitForTx(tx);
}

export async function getStoreCounts(): Promise<Record<string, number>> {
  const db = await openDatabase();
  const names = Object.values(STORES);
  const counts: Record<string, number> = {};
  await Promise.all(
    names.map(
      (name) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction(name, "readonly");
          const req = tx.objectStore(name).count();
          req.onsuccess = () => {
            counts[name] = req.result;
            resolve();
          };
          req.onerror = () => reject(req.error ?? new Error(`Count failed for ${name}`));
        }),
    ),
  );
  return counts;
}

/**
 * Clears all AgentContract-local IndexedDB stores. Does not touch BYOK credentials
 * owned by the official browser runtime (which has its own delete control).
 */
export async function clearAllLocalData(): Promise<void> {
  const db = await openDatabase();
  const names = Object.values(STORES);
  const tx = db.transaction(names, "readwrite");
  for (const name of names) {
    tx.objectStore(name).clear();
  }
  await waitForTx(tx);
}
