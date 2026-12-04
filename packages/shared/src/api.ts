export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[] | undefined>;
  };
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
}
