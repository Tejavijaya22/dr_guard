import requests
from config import Config


class SupabaseServiceError(Exception):
    def __init__(self, message, status_code=500, code=None):
        super().__init__(message)
        self.status_code = status_code
        self.code = code


class SupabaseClient:
    """
    Lightweight REST/Auth/Storage client for Supabase.
    Uses user JWT tokens for RLS-enforced operations and optional service-role key for admin operations.
    """

    def __init__(self):
        self.url = Config.SUPABASE_URL
        self.anon_key = Config.SUPABASE_ANON_KEY
        self.service_key = Config.SUPABASE_SERVICE_ROLE_KEY

    @property
    def is_configured(self):
        return bool(self.url and self.anon_key)

    @property
    def has_service_role(self):
        return bool(self.url and self.service_key)

    def _headers(self, jwt_token=None, use_service=False, extra=None):
        key = self.service_key if (use_service and self.service_key) else self.anon_key
        headers = {
            "apikey": key,
            "Content-Type": "application/json",
        }
        if use_service and self.service_key:
            headers["Authorization"] = f"Bearer {self.service_key}"
        elif jwt_token:
            headers["Authorization"] = f"Bearer {jwt_token}"
        elif key:
            headers["Authorization"] = f"Bearer {key}"
        if extra:
            headers.update(extra)
        return headers

    def get_auth_user(self, jwt_token):
        if not self.is_configured or not jwt_token:
            return None
        try:
            r = requests.get(
                f"{self.url}/auth/v1/user",
                headers={"apikey": self.anon_key, "Authorization": f"Bearer {jwt_token}"},
                timeout=8,
            )
            if r.status_code == 200:
                return r.json()
            return None
        except requests.RequestException:
            return None

    def query_table(self, table, params=None, jwt_token=None, use_service=False):
        if not self.is_configured:
            raise SupabaseServiceError("Supabase is not configured", 503)
        r = requests.get(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(jwt_token=jwt_token, use_service=use_service),
            params=params or {},
            timeout=10,
        )
        if r.status_code >= 400:
            raise SupabaseServiceError(r.text, r.status_code)
        return r.json()

    def insert_row(self, table, payload, jwt_token=None, use_service=False, upsert=False, on_conflict=None):
        if not self.is_configured:
            raise SupabaseServiceError("Supabase is not configured", 503)
        prefer = "return=representation"
        if upsert:
            prefer = "resolution=merge-duplicates,return=representation"
        params = {"on_conflict": on_conflict} if (upsert and on_conflict) else {}
        r = requests.post(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(
                jwt_token=jwt_token,
                use_service=use_service,
                extra={"Prefer": prefer},
            ),
            params=params,
            json=payload,
            timeout=10,
        )
        if r.status_code >= 400:
            raise SupabaseServiceError(r.text, r.status_code)
        data = r.json()
        return data[0] if isinstance(data, list) and data else data

    def update_rows(self, table, match_params, payload, jwt_token=None, use_service=False):
        if not self.is_configured:
            raise SupabaseServiceError("Supabase is not configured", 503)
        r = requests.patch(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(
                jwt_token=jwt_token,
                use_service=use_service,
                extra={"Prefer": "return=representation"},
            ),
            params=match_params,
            json=payload,
            timeout=10,
        )
        if r.status_code >= 400:
            raise SupabaseServiceError(r.text, r.status_code)
        return r.json()

    def delete_rows(self, table, match_params, jwt_token=None, use_service=False):
        if not self.is_configured:
            raise SupabaseServiceError("Supabase is not configured", 503)
        r = requests.delete(
            f"{self.url}/rest/v1/{table}",
            headers=self._headers(
                jwt_token=jwt_token,
                use_service=use_service,
                extra={"Prefer": "return=representation"},
            ),
            params=match_params,
            timeout=10,
        )
        if r.status_code >= 400:
            raise SupabaseServiceError(r.text, r.status_code)
        return r.json()

    def upload_storage_file(self, bucket, storage_path, file_bytes, content_type, jwt_token=None, use_service=False):
        if not self.is_configured:
            raise SupabaseServiceError("Supabase is not configured", 503)
        headers = self._headers(jwt_token=jwt_token, use_service=use_service)
        headers["Content-Type"] = content_type
        headers["x-upsert"] = "true"
        r = requests.post(
            f"{self.url}/storage/v1/object/{bucket}/{storage_path}",
            headers=headers,
            data=file_bytes,
            timeout=20,
        )
        if r.status_code >= 400:
            raise SupabaseServiceError(r.text, r.status_code)
        return r.json()

    def create_signed_url(self, bucket, storage_path, expires_in=3600, jwt_token=None, use_service=False):
        if not self.is_configured:
            return None
        r = requests.post(
            f"{self.url}/storage/v1/object/sign/{bucket}/{storage_path}",
            headers=self._headers(jwt_token=jwt_token, use_service=use_service),
            json={"expiresIn": expires_in},
            timeout=10,
        )
        if r.status_code == 200:
            signed_path = r.json().get("signedURL", "")
            if signed_path.startswith("http"):
                return signed_path
            return f"{self.url}/storage/v1{signed_path}"
        return None

    def delete_storage_file(self, bucket, storage_path, jwt_token=None, use_service=False):
        if not self.is_configured:
            return False
        r = requests.delete(
            f"{self.url}/storage/v1/object/{bucket}/{storage_path}",
            headers=self._headers(jwt_token=jwt_token, use_service=use_service),
            timeout=10,
        )
        return r.status_code < 400


supabase_client = SupabaseClient()
