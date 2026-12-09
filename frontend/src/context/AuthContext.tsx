
import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

import type { ReactNode } from "react";

type User = {
    id: string;
    full_name: string;
    email: string;
    role: string;
};

type Session = {
    access_token: string;
    user: User;
};

type AuthValue = {
    session: Session | null;
    loading: boolean;
    role: string | null;
    refreshProfile: () => Promise<void>;
};

const API_URL = "http://localhost:4000";

const C = createContext<AuthValue>({
    session: null,
    loading: true,
    role: null,
    refreshProfile: async () => {}
});

export const useAuth = () => useContext(C);

export function AuthProvider({
                                 children
                             }: {
    children: ReactNode;
}) {
    const [session, setSession] = useState<Session | null>(null);
    const [role, setRole] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const refreshProfile = async () => {
        const token = localStorage.getItem("campusq_token");

        if (!token) {
            setSession(null);
            setRole(null);
            setLoading(false);
            return;
        }

        try {
            const response = await fetch(
                `${API_URL}/api/auth/me`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                localStorage.removeItem("campusq_token");
                setSession(null);
                setRole(null);
                return;
            }

            const result = await response.json();

            const user = result.data;

            setSession({
                access_token: token,
                user
            });

            setRole(user.role);

        } catch (error) {
            console.error("Profile loading failed:", error);
            setSession(null);
            setRole(null);

        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void refreshProfile();
    }, []);

    return (
        <C.Provider
            value={{
                session,
                loading,
                role,
                refreshProfile
            }}
        >
            {children}
        </C.Provider>
    );
}
