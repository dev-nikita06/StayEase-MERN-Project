import { createContext, useState, useContext } from "react";

/* eslint-disable react-refresh/only-export-components -- This module exports both the provider and its consumer hook. */

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {

  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("user");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      localStorage.removeItem("user");
      return null;
    }
  });

  const [token, setToken] = useState(() => {
    return localStorage.getItem("token") || null;
  });

  const login = (userData, authToken) => {
  localStorage.setItem("user", JSON.stringify(userData));
  localStorage.setItem("token", authToken);

  setUser(userData);
  setToken(authToken);
};

const logout = () => {
  localStorage.removeItem("user");
  localStorage.removeItem("token");

  setUser(null);
  setToken(null);
};

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        setUser,
        setToken,
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () =>{
    const context = useContext(AuthContext);

    if (!context) {
      throw new Error("useAuth must be used within an AuthProvider");
    }

    return context;
}