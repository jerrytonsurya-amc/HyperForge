
export type SecurityRuleContext = {
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete' | 'write';
  requestResourceData?: any;
};

export class FirestorePermissionError extends Error {
  public context: SecurityRuleContext;
  
  constructor(context: SecurityRuleContext) {
    // Construct a developer-friendly message
    const message = `FirestoreError: Missing or insufficient permissions: The following request was denied by Firestore Security Rules:\n${JSON.stringify({
      // Re-create a simplified version of the context for display
      auth: { uid: '...(available in server logs)...', token: '...(available in server logs)...' },
      method: context.operation,
      path: `/databases/(default)/documents/${context.path}`,
      requestData: context.requestResourceData,
    }, null, 2)}`;
    
    super(message);
    this.name = 'FirestorePermissionError';
    this.context = context;
    
    // This helps in getting the stack trace right
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
