
import os
from locust import HttpUser, task, between


class DevTrackUser(HttpUser):
    wait_time = between(1, 3)

    def on_start(self):
        email = os.getenv("DEVTRACK_EMAIL")
        password = os.getenv("DEVTRACK_PASSWORD")

        if not email or not password:
            raise RuntimeError(
                "Set DEVTRACK_EMAIL and DEVTRACK_PASSWORD first."
            )

        response = self.client.post(
            "/auth/login",
            json={
                "email": email,
                "password": password,
            },
            name="/auth/login",
        )

        if response.status_code != 200:
            raise RuntimeError(
                f"Login failed: HTTP {response.status_code}"
            )

        token = response.json().get("access_token")

        if not token:
            raise RuntimeError("Login response did not contain access_token.")

        self.client.headers.update({
            "Authorization": f"Bearer {token}"
        })

    @task(3)
    def get_current_user(self):
        self.client.get(
            "/users/me",
            name="/users/me",
        )

    @task(2)
    def get_projects(self):
        self.client.get(
            "/projects",
            name="/projects",
        )

    @task(1)
    def health_check(self):
        self.client.get(
            "/health",
            name="/health",
        )
