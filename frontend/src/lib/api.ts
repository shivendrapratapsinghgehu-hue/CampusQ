
import axios from "axios";

const API_URL = "http://localhost:4000/api";

export const api = axios.create({
    baseURL: API_URL,
    timeout: 15000
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem("campusq_token");

    if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});
