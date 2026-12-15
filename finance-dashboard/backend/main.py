
# =====================================
# PERSONAL FINANCE BACKEND
# =====================================

import sqlite3
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


# 1. Create FastAPI application

app = FastAPI(title="Personal Finance API")


# 2. Connect frontend with backend

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:3000",
        "http://localhost:3000",
    ],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)


# 3. Create database path

DATABASE = Path(__file__).resolve().parent / "finance.db"


# 4. Database connection

def get_connection():

    connection = sqlite3.connect(DATABASE)

    connection.row_factory = sqlite3.Row

    return connection


# 5. Create transaction table

def create_table():

    connection = get_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            amount REAL NOT NULL,
            type TEXT NOT NULL,
            category TEXT NOT NULL,
            date TEXT NOT NULL
        )
    """)

    connection.commit()

    connection.close()


# Create table when backend starts

create_table()


# 6. Define transaction data

class Transaction(BaseModel):

    name: str = Field(min_length=1, max_length=100)

    amount: float = Field(gt=0)

    type: Literal["income", "expense"]

    category: str = "Other"

    date: str


# 7. Get all transactions

@app.get("/api/transactions")
def get_transactions():

    connection = get_connection()

    transactions = connection.execute(
        "SELECT * FROM transactions ORDER BY date DESC, id DESC"
    ).fetchall()

    connection.close()

    return [dict(item) for item in transactions]


# 8. Add new transaction

@app.post("/api/transactions")
def add_transaction(transaction: Transaction):

    name = transaction.name.strip()

    if not name:

        raise HTTPException(
            status_code=400,
            detail="Transaction name cannot be empty"
        )


    connection = get_connection()

    cursor = connection.execute("""
        INSERT INTO transactions
        (name, amount, type, category, date)
        VALUES (?, ?, ?, ?, ?)
    """, (
        name,
        transaction.amount,
        transaction.type,
        transaction.category,
        transaction.date
    ))

    connection.commit()


    new_transaction = connection.execute(
        "SELECT * FROM transactions WHERE id = ?",
        (cursor.lastrowid,)
    ).fetchone()

    connection.close()

    return dict(new_transaction)


# 9. Delete transaction

@app.delete("/api/transactions/{transaction_id}")
def delete_transaction(transaction_id: int):

    connection = get_connection()

    cursor = connection.execute(
        "DELETE FROM transactions WHERE id = ?",
        (transaction_id,)
    )


    if cursor.rowcount == 0:

        connection.close()

        raise HTTPException(
            status_code=404,
            detail="Transaction not found"
        )


    connection.commit()

    connection.close()

    return {
        "message": "Transaction deleted successfully"
    }
