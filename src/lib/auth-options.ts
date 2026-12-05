import { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { db } from "../prisma/db";
import { verifyPassword } from "./auth";
import { Role } from "../types";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId:
        process.env.GOOGLE_CLIENT_ID ||
        process.env.GOOGLE_ID ||
        "google-client-id-placeholder",
      clientSecret:
        process.env.GOOGLE_CLIENT_SECRET ||
        process.env.GOOGLE_SECRET ||
        "google-client-secret-placeholder",
    }),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        identifier: { label: "Email or Phone", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.identifier || !credentials?.password) {
          return null;
        }
        const clean = credentials.identifier.trim().toLowerCase();
        const user =
          (await db.orm.public.User.where({ email: clean }).first()) ||
          (
            await db.orm.public.User.where({ phone: credentials.identifier.trim() }).all()
          ).find((u) => Boolean(u.password)) ||
          null;

        if (!user || !user.password || user.role !== "OWNER") {
          return null;
        }

        const isValid = verifyPassword(credentials.password, user.password);
        if (!isValid) return null;

        return {
          id: String(user.id),
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google" && user.email) {
        try {
          const cleanEmail = user.email.toLowerCase().trim();
          let dbUser = await db.orm.public.User.where({ email: cleanEmail }).first();
          if (!dbUser) {
            dbUser = await db.orm.public.User.create({
              name: user.name || "Owner",
              email: cleanEmail,
              role: "OWNER",
              ownerId: null,
              dueAmount: 0,
            });
          }
          if (dbUser.role !== "OWNER") {
            return false;
          }
          user.id = String(dbUser.id);
          user.role = dbUser.role;
          return true;
        } catch (e) {
          console.error("Error signing in with Google:", e);
          return false;
        }
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role || "OWNER";
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = (token.role as Role) || "OWNER";
      }
      return session;
    },
  },
  session: {
    strategy: "jwt",
  },
  secret: process.env.NEXTAUTH_SECRET || "furniture-studio-super-secret-key-2026",
};
