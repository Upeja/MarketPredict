import axios from "axios";

const API = axios.create({
    baseURL: "http://localhost:5000", // backend
});

export const testBackend = async () => {
    const res = await API.get("/");
    return res.data;
};
