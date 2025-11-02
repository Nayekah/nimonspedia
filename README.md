# milestone-1-tugas-besar-if-3110-web-based-development-k02-02

> Tugas Besar 1 IF3110 - Pengembangan Aplikasi Web
<p align="center">
    <img src="https://github.com/user-attachments/assets/91a1d2ab-f987-4bbf-9773-fe9cb48ca151" width="1000">
</p>

## About <a name="about"></a>

<p align="justify">Nimonspedia is a sophisticated marketplace platform that bridges independent sellers and curious buyers in a vibrant neighborhood lane. Built with pure PHP, vanilla JavaScript, and CSS, the platform serves as a bridge between sellers and buyers, offering curated discoveries, an effortless checkout, and a lively hub.</p>


<br/>

## How to Run

### Requirements
- Git (2.39+) to clone the repository
- Docker Engine 24+ / Docker Desktop 4.25+ with at least 4 GB RAM allocated
- Docker Compose v2 plugin (or `docker-compose` 1.29+) to orchestrate the services
- Optional: PHP 8.3+, Composer 2+, and PostgreSQL 14+ if you prefer to run the stack without Docker

## Dependencies

- **Backend (Composer, bundled)**: `vlucas/phpdotenv`, `ezyang/htmlpurifier`
- **Frontend (CDN)**: `Quill 1.3.6` for rich text editing
- **Container Images**: `php:8.3-fpm-alpine`, `nginx:stable-alpine`, `httpd:2.4-alpine`

<br/>

### Installations and Running the Application
1. Clone this repo
   ```bash
   git clone https://github.com/Labpro-22/milestone-1-tugas-besar-if-3110-web-based-development-k02-02.git
   ```

2. Navigate to the cloned repository.
   ```bash
   cd milestone-1-tugas-besar-if-3110-web-based-development-k02-02
   ```
   
3. To run the program with docker, do this first:
   ```bash
   cp .env.example .env
   ```

   Then, do:
   ```bash
   docker compose up --build -d

   # or

   docker-compose up --build -d
   ```

4. Access the website on :3000 (port), or:
   ```bash
   http://localhost:3000
   ```

<br/>

> [!IMPORTANT]
> Make sure to install all dependencies first and docker are successfully built

<br/>

## Snapshots


## Contributor

<div align="center">

| NIM      | Name                      | Client-Side                           | Server-Side |
|:--------:|:-------------------------:|:------------------------------------:|:-----------:|
| 13523016 | Clarissa Nethania Tambunan            | Add Product, Edit Product, Order Management         |      Add Product, Edit Product, Order Management      |
| 13523090 | Nayaka Ghana Subrata      | Register, Login, Seller Dashboard, Product Management |      Register, Login, Seller Dashboard, Product Management, Order Management      |
| 13523108 | Henry Filberto Shenelo      | Product Detail, Store Detail, Shopping Cart, Checkout    |  Product Detail, Store Detail, Shopping Cart, Checkout      |
| 13622076 | Ziyan Agil Nur Ramadhan      | Product Discovery, Order History, User Profile     | Product Discovery, Order History, User Profile  |

</div>
