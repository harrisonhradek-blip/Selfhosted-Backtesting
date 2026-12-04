from flask import Flask

def create_app():
    app = Flask(__name__, static_folder="web/static", template_folder="web/templates")

    from app.web.routes_pages import bp
    from app.web.routes_api import bp as api_bp
    app.register_blueprint(bp)
    app.register_blueprint(api_bp)

    return app
